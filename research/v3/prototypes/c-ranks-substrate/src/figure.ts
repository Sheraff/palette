/**
 * The ink field and the figure-role candidates (proposal §S7–§S8, corrected per the reviews).
 *
 * `ink(p) = (1 − a_6(p)) · ‖c_p − B_6(p)‖`: out of place at the coarsest octave and far from its
 * coarse surround. **Departure from the proposal, measured on demo-20:** the proposal's factor
 * `w = a_0` (finest-octave agreement) removed thin type — a 1–2 px stroke at 300 px has no interior
 * at σ₀ = 0.59 px, so black title text lost to a light-grey logo (`ab67…9094`: fg `#ececec` on
 * white with the black `#070506` demoted to accent). The antialias/ringing class `w` was meant to
 * exclude is handled instead by the window cascade: fringe pixels sit at a smaller surround
 * distance than the stroke core and rank below it, so the window's median lands on the core. This is the causal fix for P3's deferred
 * white-type-on-photo defect: only the *pixel's own* fine neighbourhood must be coherent; the
 * ground may be as noisy as it likes.
 *
 * Candidates are the cascade pixels of the ink ordering's windows (P3's band-then-cascade), and
 * **every** window is walked — `1/τ` of them cover the whole ordering — so there is no candidate
 * wall (the review's K=8 objection). The election itself lives in `pipeline.ts`: the contract's
 * floors *filter*, ink rank (identity) *picks* within the feasible set.
 */

import type { DecodedImage } from "./decode.ts"
import type { LadderFields } from "./ladder.ts"
import { TRIM_LEVEL } from "./constants.ts"
import { cascadePixel, labDistance, sortByKey, topWindow, windowCount } from "./primitives.ts"

export type InkOrdering = Readonly<{
	ink: Float64Array
	/** Eligible pixels ascending by ink; the top window is the most ink-like. */
	sorted: Int32Array
	windows: number
}>

export function computeInkOrdering(image: DecodedImage, fields: LadderFields): InkOrdering {
	const { lab, eligibleIndices } = image
	const count = image.width * image.height
	const ink = new Float64Array(count)
	const far = fields.farSurround
	for (let i = 0; i < eligibleIndices.length; i += 1) {
		const index = eligibleIndices[i]
		const at = index * 3
		const d = Math.hypot(lab[at] - far.L[index], lab[at + 1] - far.a[index], lab[at + 2] - far.b[index])
		ink[index] = (1 - fields.farAgreement[index]) * d
	}
	const sorted = sortByKey(eligibleIndices, (index) => ink[index])
	return { ink, sorted, windows: windowCount(sorted.length, TRIM_LEVEL) }
}

export type InkCandidate = Readonly<{ window: number; pixel: number; populationSize: number }>

/**
 * The cascade pixel of window `k` of the ink ordering (k = 0 is the most ink-like), taken over the
 * window's pixels that are **distinct from every field end** (frozen regional bar).
 *
 * Departure from the proposal, measured on demo-20 (`ab67…2a4a`, a near-black cover with small
 * white type): a window of τ = 5 % of the image is wider than a small mark, so the plain cascade's
 * median landed on the ground pixels beside the mark and every window published the background.
 * Restricting to pixels the contract already calls a different colour from the ends makes the
 * median a median *of the mark*. The bar is used as a membership test here — a comparison against
 * the contract's own ruler, inside an order statistic — and is recorded as such.
 */
export function inkCandidate(image: DecodedImage, ordering: InkOrdering, k: number, ends: readonly number[], barBetween: (a: number, b: number) => number): InkCandidate | null {
	if (k < 0 || k >= ordering.windows) return null
	const window = topWindow(ordering.sorted, TRIM_LEVEL, k)
	if (window.length === 0) return null
	const kept: number[] = []
	for (let i = 0; i < window.length; i += 1) {
		const pixel = window[i]
		let distinct = true
		for (const end of ends) {
			if (labDistance(image.lab, pixel, end) < barBetween(pixel, end)) {
				distinct = false
				break
			}
		}
		if (distinct) kept.push(pixel)
	}
	if (kept.length === 0) return null
	const pixel = cascadePixel(kept, kept.length, image.lab, image.rgb)
	if (pixel < 0) return null
	return { window: k, pixel, populationSize: kept.length }
}

/** Every window's candidate, most ink-like first, de-duplicated by exact triple. */
export function inkCandidates(image: DecodedImage, ordering: InkOrdering, ends: readonly number[], barBetween: (a: number, b: number) => number): InkCandidate[] {
	const out: InkCandidate[] = []
	const seen = new Set<number>()
	for (let k = 0; k < ordering.windows; k += 1) {
		const candidate = inkCandidate(image, ordering, k, ends, barBetween)
		if (candidate === null) continue
		const at = candidate.pixel * 3
		const packed = (image.rgb[at] << 16) | (image.rgb[at + 1] << 8) | image.rgb[at + 2]
		if (seen.has(packed)) continue
		seen.add(packed)
		out.push(candidate)
	}
	return out
}
