/**
 * The octave ladder — the new substrate (proposal §S3).
 *
 * At each of `LADDER_OCTAVES` scales σ_j = longEdge·2^j/512 (j = 0…6, so σ_6 = longEdge/8) the
 * linear-light image is blurred (P6's box ladder, in linear light) and converted to OKLab, giving a
 * **surround colour** B_j(p). Then, per pixel:
 *
 * - s_j(p) = ‖c_p − B_j(p)‖, the surround dissimilarity at octave j (P6's blur-ladder surround);
 * - a_j(p) = clamp01(1 − s_j(p) / (κ·bar(p))) — agreement, in ruler units;
 * - E(p) = Σ_j a_j(p) — **extent**: how deep inside its own material a pixel sits, as a continuous
 *   area integral (replaces P3's binary edge → distance transform);
 * - w(p) = a_0(p) — eligibility weight (ringing, antialias fringe and accidental shadow ≈ 0);
 * - M(p) = a_0(p)·(1 − a_6(p)) — markness: locally coherent, globally out of place;
 * - B_6 is kept for the ink field.
 *
 * ## The Lipschitz line
 *
 * Every field here is an integral or order statistic over an area, free of any binary, with a
 * written bound: a perturbation of ε (OKLab) at one pixel moves s_j at that pixel by ≤ ε and B_j
 * elsewhere by O(ε/σ_j²)·kernel mass; so a_j moves by ≤ 2ε/(κ·bar) and E by ≤ 7·2ε/(κ·bar). No
 * threshold is propagated: nothing here compares against the bar and produces a boolean.
 *
 * Octaves are indexed to the **long edge**, so the same physical structure yields the same extent at
 * 300 px and 3000 px — the specific repair for P3's measured −0.212 resolution slope.
 *
 * Ineligible (alpha < 255) pixels take part in the blur as their raw values (the corpus is 100 %
 * opaque JPEG; PHASE_0 §1 refuses transparent input anyway) and receive E = w = M = 0.
 */

import { blurPlaneInPlace } from "./blur.ts"
import { KAPPA, LADDER_COARSEST_FRACTION, LADDER_FINEST_FRACTION, LADDER_OCTAVES, MIN_BLUR_SIGMA } from "./constants.ts"
import type { DecodedImage } from "./decode.ts"
import { clamp01 } from "./primitives.ts"

export type LadderFields = Readonly<{
	sigmas: readonly number[]
	/** Extent, in [0, LADDER_OCTAVES]. */
	extent: Float64Array
	/** Eligibility weight, in [0, 1]. */
	weight: Float64Array
	/** Markness, in [0, 1]. */
	markness: Float64Array
	/** a_6: agreement with the coarsest surround, in [0, 1]. */
	farAgreement: Float64Array
	/** Coarsest surround in OKLab (planes), for the ink field. */
	farSurround: Readonly<{ L: Float32Array; a: Float32Array; b: Float32Array }>
	/** Per-octave mean agreement over eligible pixels — a diagnostic of E's dynamic range. */
	meanAgreement: readonly number[]
}>

/** σ per octave in pixels, finest first. */
export function ladderSigmas(longEdge: number): number[] {
	const ratio = (LADDER_COARSEST_FRACTION / LADDER_FINEST_FRACTION) ** (1 / (LADDER_OCTAVES - 1))
	const sigmas: number[] = []
	for (let j = 0; j < LADDER_OCTAVES; j += 1) {
		sigmas.push(Math.max(MIN_BLUR_SIGMA, longEdge * LADDER_FINEST_FRACTION * ratio ** j))
	}
	return sigmas
}

function linearToOkLab(r: number, g: number, b: number, out: Float64Array): void {
	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
	const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
	out[0] = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s
	out[1] = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s
	out[2] = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
}

export function computeLadderFields(image: DecodedImage): LadderFields {
	const { width, height, lab, eligible, bar } = image
	const count = width * height
	const sigmas = ladderSigmas(image.longEdge)

	const red = Float32Array.from(image.linear.red)
	const green = Float32Array.from(image.linear.green)
	const blue = Float32Array.from(image.linear.blue)
	const scratch = new Float32Array(count)

	const extent = new Float64Array(count)
	const weight = new Float64Array(count)
	const markness = new Float64Array(count)
	const farAgreement = new Float64Array(count)
	const surroundL = new Float32Array(count)
	const surroundA = new Float32Array(count)
	const surroundB = new Float32Array(count)
	const meanAgreement: number[] = []
	const okLab = new Float64Array(3)
	const eligibleCount = image.eligibleIndices.length

	let previousSigma = 0
	for (let j = 0; j < LADDER_OCTAVES; j += 1) {
		const target = sigmas[j]
		// Gaussians add in quadrature: blur the previous rung by the increment that lifts it to σ_j.
		const step = Math.sqrt(Math.max(0, target * target - previousSigma * previousSigma))
		previousSigma = target
		blurPlaneInPlace(red, scratch, width, height, step)
		blurPlaneInPlace(green, scratch, width, height, step)
		blurPlaneInPlace(blue, scratch, width, height, step)

		let agreementSum = 0
		for (let index = 0; index < count; index += 1) {
			linearToOkLab(red[index], green[index], blue[index], okLab)
			if (j === LADDER_OCTAVES - 1) {
				surroundL[index] = okLab[0]
				surroundA[index] = okLab[1]
				surroundB[index] = okLab[2]
			}
			if (eligible[index] === 0) continue
			const at = index * 3
			const s = Math.hypot(lab[at] - okLab[0], lab[at + 1] - okLab[1], lab[at + 2] - okLab[2])
			const agreement = clamp01(1 - s / (KAPPA * bar[index]))
			extent[index] += agreement
			agreementSum += agreement
			if (j === 0) weight[index] = agreement
			if (j === LADDER_OCTAVES - 1) {
				markness[index] = weight[index] * (1 - agreement)
				farAgreement[index] = agreement
			}
		}
		meanAgreement.push(agreementSum / Math.max(1, eligibleCount))
	}

	return {
		sigmas,
		extent,
		weight,
		markness,
		farAgreement,
		farSurround: { L: surroundL, a: surroundA, b: surroundB },
		meanAgreement,
	}
}
