/**
 * Separable near-Gaussian blur by repeated box passes, clamp-padded, in place.
 *
 * Provenance: ported verbatim in substance from P6
 * `.worktrees/p6-figureground/research/v3/prototypes/p6-figureground/src/substrate/blur.ts`
 * (commit dd9099ba; Kovesi 2010 widths chosen by exhaustive minimisation; verified there to
 * realise σ within ~0.17 px). Clamp-to-edge padding leaves a flat field exactly flat, which is what
 * "a field is its own surround" needs. Deterministic: fixed pass order, float64 accumulators.
 */

import { GAUSSIAN_BOX_PASSES, MIN_BLUR_SIGMA } from "./constants.ts"

export function boxSizesForSigma(sigma: number, passes: number = GAUSSIAN_BOX_PASSES): number[] {
	if (!(sigma > MIN_BLUR_SIGMA)) return new Array(passes).fill(1)
	const variance = sigma * sigma
	const idealWidth = Math.sqrt((12 * variance) / passes + 1)
	let lower = Math.floor(idealWidth)
	if (lower % 2 === 0) lower -= 1
	if (lower < 1) lower = 1
	const upper = lower + 2
	const lowerVariance = (lower * lower - 1) / 12
	const upperVariance = (upper * upper - 1) / 12
	let bestCount = 0
	let bestError = Number.POSITIVE_INFINITY
	for (let count = 0; count <= passes; count += 1) {
		const realised = Math.sqrt(count * lowerVariance + (passes - count) * upperVariance)
		const error = Math.abs(realised - sigma)
		if (error < bestError) {
			bestError = error
			bestCount = count
		}
	}
	const sizes: number[] = []
	for (let pass = 0; pass < passes; pass += 1) sizes.push(pass < bestCount ? lower : upper)
	return sizes
}

const VERTICAL_COLUMN_BLOCK = 64

export function boxBlurHorizontal(source: Float32Array, target: Float32Array, width: number, height: number, radius: number): void {
	if (radius <= 0) {
		target.set(source)
		return
	}
	const inverse = 1 / (2 * radius + 1)
	const last = width - 1
	const walk = radius < last ? radius : last
	const overhang = radius > last ? radius - last : 0
	for (let y = 0; y < height; y += 1) {
		const row = y * width
		let sum = source[row] * (radius + 1)
		for (let offset = 1; offset <= walk; offset += 1) sum += source[row + offset]
		if (overhang > 0) sum += source[row + last] * overhang
		for (let x = 0; x < width; x += 1) {
			target[row + x] = sum * inverse
			const enter = x + radius + 1
			const leave = x - radius
			sum += source[row + (enter < last ? enter : last)] - source[row + (leave > 0 ? leave : 0)]
		}
	}
}

export function boxBlurVertical(source: Float32Array, target: Float32Array, width: number, height: number, radius: number): void {
	if (radius <= 0) {
		target.set(source)
		return
	}
	const inverse = 1 / (2 * radius + 1)
	const last = height - 1
	const accumulator = new Float64Array(VERTICAL_COLUMN_BLOCK)
	const walk = radius < last ? radius : last
	const overhang = radius > last ? radius - last : 0
	for (let firstColumn = 0; firstColumn < width; firstColumn += VERTICAL_COLUMN_BLOCK) {
		const columns = Math.min(VERTICAL_COLUMN_BLOCK, width - firstColumn)
		for (let column = 0; column < columns; column += 1) accumulator[column] = source[firstColumn + column] * (radius + 1)
		for (let offset = 1; offset <= walk; offset += 1) {
			const row = offset * width + firstColumn
			for (let column = 0; column < columns; column += 1) accumulator[column] += source[row + column]
		}
		if (overhang > 0) {
			const row = last * width + firstColumn
			for (let column = 0; column < columns; column += 1) accumulator[column] += source[row + column] * overhang
		}
		for (let y = 0; y < height; y += 1) {
			const outRow = y * width + firstColumn
			const enter = y + radius + 1
			const leave = y - radius
			const enterRow = (enter < last ? enter : last) * width + firstColumn
			const leaveRow = (leave > 0 ? leave : 0) * width + firstColumn
			for (let column = 0; column < columns; column += 1) {
				target[outRow + column] = accumulator[column] * inverse
				accumulator[column] += source[enterRow + column] - source[leaveRow + column]
			}
		}
	}
}

/** Blur one plane by σ in place; `scratch` is clobbered. */
export function blurPlaneInPlace(plane: Float32Array, scratch: Float32Array, width: number, height: number, sigma: number): void {
	const sizes = boxSizesForSigma(sigma)
	let source = plane
	let target = scratch
	for (const size of sizes) {
		boxBlurHorizontal(source, target, width, height, (size - 1) / 2)
		const swap = source
		source = target
		target = swap
	}
	for (const size of sizes) {
		boxBlurVertical(source, target, width, height, (size - 1) / 2)
		const swap = source
		source = target
		target = swap
	}
	if (source !== plane) plane.set(source)
}
