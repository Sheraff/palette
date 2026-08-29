/**
 * The ground band and the field roles (proposal §S5–§S6): background, surface and the gradient
 * boolean, decided as one object off one decomposition.
 *
 * - Γ(p) = E·w·g. The **ground band** is the top `GROUND_QUANTILE` window of Γ — an eligibility
 *   gate on the two field seats (stated as such in the README).
 * - Within the band, order by the fit's `t`; the two ends are the cascade pixels of the low-t and
 *   high-t windows of `END_WINDOW_FRACTION` of the band. Two exact artwork pixels A and B.
 * - **Polarity**: background = the end whose window carries the larger Γ mass (presence mass as
 *   evidence about *which role*, never as eligibility — P6's inheritance note).
 * - **Collapse**: if A and B are within their pair's frozen regional bar, `surfaceCollapsed`.
 * - **Gradient boolean**: sample the OKLab segment A→B at `RAMP_SUPPORT_SAMPLES` points; support(u)
 *   = Σ_band clamp01(1 − ‖c_q − u‖/(κ·bar_q))·Γ_q; ρ = min/median over the samples; gradient iff
 *   not collapsed and ρ > ρ*. A ramp through colours the artwork does not contain has no mid-ramp
 *   support. A and B are computed identically on both branches, so the boolean cannot feed back
 *   into the colours (neutrality by construction).
 */

import { sameColorBar, colorFromRgb } from "../../../src/contract/color.ts"
import { END_WINDOW_FRACTION, GRADIENT_SUPPORT_RATIO, GROUND_QUANTILE, KAPPA, NO_FIELD_EXPLAINED_FRACTION, RAMP_SUPPORT_SAMPLES } from "./constants.ts"
import { pixelRgb, type DecodedImage } from "./decode.ts"
import type { FieldFit } from "./fit.ts"
import type { LadderFields } from "./ladder.ts"
import { cascadePixel, clamp01, labDistance, sortByKey, topWindow } from "./primitives.ts"

export type FieldRoles = Readonly<{
	gamma: Float64Array
	band: Int32Array
	lowEnd: number
	highEnd: number
	lowMass: number
	highMass: number
	background: number
	surface: number
	collapsed: boolean
	/** True when the fit explained less than `NO_FIELD_EXPLAINED_FRACTION` and Γ was read off extent alone. */
	noField: boolean
	/** Support profile along background→surface, in Γ mass units. */
	supportProfile: readonly number[]
	supportRatio: number
	gradient: boolean
	/** Normalised t of the two ends within the band's own span. */
	tLow: number
	tHigh: number
}>

/**
 * The pair's bar, exactly as the contract's `sameColorBar` defines it: the larger of the two
 * pixels' regional bars. Read off the decoded per-pixel bar plane rather than through
 * `colorFromRgb` (profiled: the contract's constructor was 40 % of a run when called per pixel).
 * `assertBarAgrees` below pins the equivalence at load.
 */
export function barBetween(image: DecodedImage, first: number, second: number): number {
	return image.bar[first] > image.bar[second] ? image.bar[first] : image.bar[second]
}

/** Pin: the plane-form pair bar is the contract's `sameColorBar` (checked on the first decoded image). */
export function assertBarAgrees(image: DecodedImage): void {
	const n = Math.min(64, image.eligibleIndices.length)
	for (let i = 0; i < n; i += 1) {
		const a = image.eligibleIndices[i]
		const b = image.eligibleIndices[image.eligibleIndices.length - 1 - i]
		const theirs = sameColorBar(colorFromRgb(pixelRgb(image, a)), colorFromRgb(pixelRgb(image, b)))
		if (theirs !== barBetween(image, a, b)) throw new Error("c-ranks-substrate: pair bar disagrees with sameColorBar")
	}
}

function massOf(gamma: Float64Array, window: Int32Array): number {
	let sum = 0
	for (let i = 0; i < window.length; i += 1) sum += gamma[window[i]]
	return sum
}

export function chooseFieldRoles(image: DecodedImage, fields: LadderFields, fit: FieldFit): FieldRoles {
	const { lab, rgb, eligibleIndices } = image
	const count = image.width * image.height
	const gamma = new Float64Array(count)
	const noField = fit.explained < NO_FIELD_EXPLAINED_FRACTION
	for (let i = 0; i < eligibleIndices.length; i += 1) {
		const index = eligibleIndices[i]
		gamma[index] = fields.extent[index] * fields.weight[index] * (noField ? 1 : fit.explainedWeight[index])
	}
	const byGamma = sortByKey(eligibleIndices, (index) => gamma[index])
	const band = topWindow(byGamma, GROUND_QUANTILE, 0)

	const byT = sortByKey(band, (index) => fit.t[index])
	const size = Math.max(1, Math.ceil(END_WINDOW_FRACTION * byT.length))
	const lowWindow = byT.subarray(0, size)
	const highWindow = byT.subarray(byT.length - size)
	const lowEnd = cascadePixel(lowWindow, lowWindow.length, lab, rgb)
	const highEnd = cascadePixel(highWindow, highWindow.length, lab, rgb)
	const lowMass = massOf(gamma, lowWindow)
	const highMass = massOf(gamma, highWindow)
	// Ties fall to the low-t end — a fixed convention, reached only on exactly equal masses.
	const lowIsBackground = lowMass >= highMass
	const background = lowIsBackground ? lowEnd : highEnd
	const surface = lowIsBackground ? highEnd : lowEnd
	const collapsed = labDistance(lab, background, surface) < barBetween(image, background, surface)

	// Support profile along the segment background → surface.
	const profile: number[] = []
	const a = background * 3
	const b = surface * 3
	for (let k = 0; k < RAMP_SUPPORT_SAMPLES; k += 1) {
		const u = k / (RAMP_SUPPORT_SAMPLES - 1)
		const l = lab[a] + (lab[b] - lab[a]) * u
		const aa = lab[a + 1] + (lab[b + 1] - lab[a + 1]) * u
		const bb = lab[a + 2] + (lab[b + 2] - lab[a + 2]) * u
		let support = 0
		for (let i = 0; i < band.length; i += 1) {
			const q = band[i]
			const at = q * 3
			const d = Math.hypot(lab[at] - l, lab[at + 1] - aa, lab[at + 2] - bb)
			support += clamp01(1 - d / (KAPPA * image.bar[q])) * gamma[q]
		}
		profile.push(support)
	}
	const sorted = [...profile].sort((x, y) => x - y)
	const median = sorted[Math.floor((sorted.length - 1) / 2)]
	const min = sorted[0]
	const supportRatio = median > 0 ? min / median : 0
	const gradient = !collapsed && supportRatio > GRADIENT_SUPPORT_RATIO

	const tMin = fit.t[byT[0]]
	const tMax = fit.t[byT[byT.length - 1]]
	const span = tMax - tMin > 0 ? tMax - tMin : 1
	return {
		gamma,
		band,
		lowEnd,
		highEnd,
		lowMass,
		highMass,
		background,
		surface,
		collapsed,
		noField,
		supportProfile: profile,
		supportRatio,
		gradient,
		tLow: (fit.t[lowEnd] - tMin) / span,
		tHigh: (fit.t[highEnd] - tMin) / span,
	}
}
