/**
 * Robust affine field fit (proposal §S4) — P5's core idea, re-implemented from its description.
 *
 * Per OKLab channel, `c ≈ c0 + cx·x + cy·y` on normalised coordinates, fitted by Tukey-biweight
 * IRLS with **one weight per pixel shared by the three channels** (the residual norm decides), the
 * initial weights being `E·w` (extent × eligibility) so the solve starts on the material the ladder
 * already calls ground. The solve runs on a deterministic stratified lattice of ≈`FIT_SAMPLE_TARGET`
 * pixels; residuals, `g`, the explained fraction and `t` are then recomputed **at full resolution**
 * against the converged model. Decisions: none — this file is diagnosis.
 *
 * Outputs:
 * - `residual[p]` = ‖c_p − fit(p)‖;  `g[p]` = clamp01(1 − residual/(κ·bar)) — field-explained;
 * - `explained` = Σ w·g / Σ w — the absolute-form explained fraction (P5's reworked detector);
 * - `t[p]` = projection of p's normalised position onto the fit's own colour-gradient direction
 *   (top eigenvector of GᵀG, G the 3×2 spatial coefficient matrix), raw — the field module
 *   normalises it over the ground band.
 *
 * P5 provenance: `.worktrees/p5-fieldfit/.../src/fieldfit.ts` (commit e7c0f508) is the
 * description this follows; no code is copied.
 */

import { FIT_SAMPLE_TARGET, IRLS_ITERATIONS, KAPPA, MAD_SCALE, TUKEY_C } from "./constants.ts"
import type { DecodedImage } from "./decode.ts"
import { clamp01 } from "./primitives.ts"

export type FieldFit = Readonly<{
	/** 9 coefficients: [c0, cx, cy] × [L, a, b]. */
	coefficients: Float64Array
	residual: Float64Array
	explainedWeight: Float64Array
	explained: number
	/** Robust residual scale at convergence (0 on a perfectly flat image). */
	scale: number
	/** Unit direction (dx, dy) of colour change in the image plane. */
	direction: readonly [number, number]
	/** Raw projection of every pixel's normalised position on `direction`. */
	t: Float64Array
	latticePixels: number
	iterations: number
}>

/** Solve the 3×3 weighted normal equations for one channel. Returns [c0, cx, cy]. */
function solveWeighted(
	sxx: Float64Array, // 6 unique entries of the symmetric design matrix: [1·1, 1·x, 1·y, x·x, x·y, y·y]
	rhs: Float64Array, // [Σw·c, Σw·x·c, Σw·y·c]
	out: Float64Array,
	offset: number,
): boolean {
	const a00 = sxx[0], a01 = sxx[1], a02 = sxx[2], a11 = sxx[3], a12 = sxx[4], a22 = sxx[5]
	const det = a00 * (a11 * a22 - a12 * a12) - a01 * (a01 * a22 - a12 * a02) + a02 * (a01 * a12 - a11 * a02)
	if (!(Math.abs(det) > 1e-18)) return false
	const i00 = (a11 * a22 - a12 * a12) / det
	const i01 = (a02 * a12 - a01 * a22) / det
	const i02 = (a01 * a12 - a02 * a11) / det
	const i11 = (a00 * a22 - a02 * a02) / det
	const i12 = (a02 * a01 - a00 * a12) / det
	const i22 = (a00 * a11 - a01 * a01) / det
	out[offset] = i00 * rhs[0] + i01 * rhs[1] + i02 * rhs[2]
	out[offset + 1] = i01 * rhs[0] + i11 * rhs[1] + i12 * rhs[2]
	out[offset + 2] = i02 * rhs[0] + i12 * rhs[1] + i22 * rhs[2]
	return true
}

function lowerMedian(values: Float64Array, count: number): number {
	if (count === 0) return 0
	const sorted = Float64Array.from(values.subarray(0, count)).sort()
	return sorted[Math.floor((count - 1) / 2)]
}

export function fitField(image: DecodedImage, initialWeight: Float64Array): FieldFit {
	const { width, height, lab, eligible, bar } = image
	const count = width * height

	// Deterministic stratified lattice: every `stride`-th pixel in both axes.
	const stride = Math.max(1, Math.ceil(Math.sqrt(count / FIT_SAMPLE_TARGET)))
	const latticeIndices: number[] = []
	for (let y = 0; y < height; y += stride) {
		for (let x = 0; x < width; x += stride) {
			const index = y * width + x
			if (eligible[index] === 1) latticeIndices.push(index)
		}
	}
	const lattice = Int32Array.from(latticeIndices)
	const n = lattice.length
	const px = new Float64Array(n)
	const py = new Float64Array(n)
	for (let i = 0; i < n; i += 1) {
		const index = lattice[i]
		const y = Math.floor(index / width)
		px[i] = (index - y * width) / width
		py[i] = y / height
	}

	const coefficients = new Float64Array(9)
	const weights = new Float64Array(n)
	for (let i = 0; i < n; i += 1) weights[i] = Math.max(initialWeight[lattice[i]], 1e-3)
	const residuals = new Float64Array(n)
	const sxx = new Float64Array(6)
	const rhs = new Float64Array(3)
	let scale = 0
	let iterations = 0

	for (let iteration = 0; iteration < IRLS_ITERATIONS; iteration += 1) {
		iterations = iteration + 1
		sxx.fill(0)
		for (let i = 0; i < n; i += 1) {
			const w = weights[i]
			const x = px[i]
			const y = py[i]
			sxx[0] += w
			sxx[1] += w * x
			sxx[2] += w * y
			sxx[3] += w * x * x
			sxx[4] += w * x * y
			sxx[5] += w * y * y
		}
		let solvable = true
		for (let channel = 0; channel < 3; channel += 1) {
			rhs.fill(0)
			for (let i = 0; i < n; i += 1) {
				const w = weights[i]
				const c = lab[lattice[i] * 3 + channel]
				rhs[0] += w * c
				rhs[1] += w * px[i] * c
				rhs[2] += w * py[i] * c
			}
			if (!solveWeighted(sxx, rhs, coefficients, channel * 3)) solvable = false
		}
		if (!solvable) {
			// Degenerate design (one column of pixels, or all weight gone): fall back to the weighted
			// mean per channel and stop. Position coefficients stay zero.
			for (let channel = 0; channel < 3; channel += 1) {
				let sum = 0
				let wsum = 0
				for (let i = 0; i < n; i += 1) {
					sum += weights[i] * lab[lattice[i] * 3 + channel]
					wsum += weights[i]
				}
				coefficients[channel * 3] = wsum > 0 ? sum / wsum : 0
				coefficients[channel * 3 + 1] = 0
				coefficients[channel * 3 + 2] = 0
			}
			break
		}

		for (let i = 0; i < n; i += 1) {
			const at = lattice[i] * 3
			const dl = lab[at] - (coefficients[0] + coefficients[1] * px[i] + coefficients[2] * py[i])
			const da = lab[at + 1] - (coefficients[3] + coefficients[4] * px[i] + coefficients[5] * py[i])
			const db = lab[at + 2] - (coefficients[6] + coefficients[7] * px[i] + coefficients[8] * py[i])
			residuals[i] = Math.hypot(dl, da, db)
		}
		const median = lowerMedian(residuals, n)
		const newScale = MAD_SCALE * median
		if (!(newScale > 0)) {
			scale = 0
			break
		}
		scale = newScale
		const cut = TUKEY_C * scale
		let changed = 0
		for (let i = 0; i < n; i += 1) {
			const u = residuals[i] / cut
			const tukey = u < 1 ? (1 - u * u) * (1 - u * u) : 0
			const next = Math.max(initialWeight[lattice[i]], 1e-3) * tukey
			changed += Math.abs(next - weights[i])
			weights[i] = next
		}
		if (changed / n < 1e-4) break
	}

	// Full-resolution readout.
	const residual = new Float64Array(count)
	const explainedWeight = new Float64Array(count)
	let explainedSum = 0
	let weightSum = 0
	for (let index = 0; index < count; index += 1) {
		if (eligible[index] === 0) continue
		const y = Math.floor(index / width)
		const x = (index - y * width) / width
		const yn = y / height
		const at = index * 3
		const dl = lab[at] - (coefficients[0] + coefficients[1] * x + coefficients[2] * yn)
		const da = lab[at + 1] - (coefficients[3] + coefficients[4] * x + coefficients[5] * yn)
		const db = lab[at + 2] - (coefficients[6] + coefficients[7] * x + coefficients[8] * yn)
		const r = Math.hypot(dl, da, db)
		residual[index] = r
		const g = clamp01(1 - r / (KAPPA * bar[index]))
		explainedWeight[index] = g
		explainedSum += initialWeight[index] * g
		weightSum += initialWeight[index]
	}

	// Direction of colour change: top eigenvector of GᵀG, G = spatial coefficients (3×2).
	const gxx = coefficients[1] ** 2 + coefficients[4] ** 2 + coefficients[7] ** 2
	const gxy = coefficients[1] * coefficients[2] + coefficients[4] * coefficients[5] + coefficients[7] * coefficients[8]
	const gyy = coefficients[2] ** 2 + coefficients[5] ** 2 + coefficients[8] ** 2
	let dx: number
	let dy: number
	if (gxx + gyy <= 0) {
		// No spatial variation at all: the 135° render direction, so a flat field still has an order.
		dx = Math.SQRT1_2
		dy = Math.SQRT1_2
	} else {
		const trace = gxx + gyy
		const disc = Math.sqrt(Math.max(0, (gxx - gyy) ** 2 / 4 + gxy * gxy))
		const lambda = trace / 2 + disc
		if (Math.abs(gxy) > 1e-15) {
			dx = lambda - gyy
			dy = gxy
		} else if (gxx >= gyy) {
			dx = 1
			dy = 0
		} else {
			dx = 0
			dy = 1
		}
		const norm = Math.hypot(dx, dy)
		dx /= norm
		dy /= norm
		// Orient so the projected colour gradient's L increases along +t — a fixed convention; which
		// end is the background is decided by mass, not by this sign.
		const dL = coefficients[1] * dx + coefficients[2] * dy
		if (dL < 0) {
			dx = -dx
			dy = -dy
		}
	}
	const t = new Float64Array(count)
	for (let index = 0; index < count; index += 1) {
		const y = Math.floor(index / width)
		t[index] = ((index - y * width) / width) * dx + (y / height) * dy
	}

	return {
		coefficients,
		residual,
		explainedWeight,
		explained: weightSum > 0 ? explainedSum / weightSum : 0,
		scale,
		direction: [dx, dy],
		t,
		latticePixels: n,
		iterations,
	}
}
