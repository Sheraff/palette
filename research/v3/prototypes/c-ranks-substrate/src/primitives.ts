/**
 * Selection primitives — ported from P3
 * `.worktrees/p3-fields/research/v3/prototypes/p3-fields/src/primitives.ts` (commit 7c4b5d96):
 * the plane-form ruler, nearest-rank quantiles, key sorts, the trimmed-rank window, and the
 * cascade pixel (iterated lower medians over L, a, b restricted to attaining pixels, then the
 * lexicographically smallest 8-bit triple — terminates on an exact artwork pixel, permutation
 * invariant).
 */

import { okLabDistance, rgbToOkLab } from "../../../src/contract/color.ts"

export function labDistance(lab: Float64Array, first: number, second: number): number {
	const a = first * 3
	const b = second * 3
	return Math.hypot(lab[a] - lab[b], lab[a + 1] - lab[b + 1], lab[a + 2] - lab[b + 2])
}

/** Distance from a pixel to an OKLab point (a created colour used as a *measurement* point only). */
export function labDistanceToPoint(lab: Float64Array, index: number, l: number, a: number, b: number): number {
	const at = index * 3
	return Math.hypot(lab[at] - l, lab[at + 1] - a, lab[at + 2] - b)
}

function assertRulerAgrees(): void {
	const probes: [number, number, number][] = [[0, 0, 0], [255, 255, 255], [17, 34, 51], [200, 30, 90], [9, 9, 10]]
	const plane = new Float64Array(probes.length * 3)
	probes.forEach((rgb, index) => {
		const lab = rgbToOkLab(rgb)
		plane[index * 3] = lab[0]
		plane[index * 3 + 1] = lab[1]
		plane[index * 3 + 2] = lab[2]
	})
	for (let i = 0; i < probes.length; i += 1) {
		for (let j = 0; j < probes.length; j += 1) {
			if (labDistance(plane, i, j) !== okLabDistance(rgbToOkLab(probes[i]), rgbToOkLab(probes[j]))) {
				throw new Error("c-ranks-substrate: plane-form ruler disagrees with the contract's okLabDistance")
			}
		}
	}
}
assertRulerAgrees()

export function quantileIndex(n: number, q: number): number {
	if (n <= 0) return 0
	return Math.min(n - 1, Math.max(0, Math.round(q * (n - 1))))
}

/** Sort pixel indices ascending by a scalar key; ties break on the pixel index (intrinsic). */
export function sortByKey(indices: Int32Array, key: (index: number) => number): Int32Array {
	const n = indices.length
	const keys = new Float64Array(n)
	for (let i = 0; i < n; i += 1) keys[i] = key(indices[i])
	const order = new Int32Array(n)
	for (let i = 0; i < n; i += 1) order[i] = i
	order.sort((left, right) => {
		const difference = keys[left] - keys[right]
		if (difference !== 0) return difference < 0 ? -1 : 1
		return indices[left] - indices[right]
	})
	const out = new Int32Array(n)
	for (let i = 0; i < n; i += 1) out[i] = indices[order[i]]
	return out
}

/** The top `fraction` of a sorted (ascending) ordering, stepped `step` whole windows down. */
export function topWindow(sorted: Int32Array, fraction: number, step: number): Int32Array {
	const n = sorted.length
	if (n === 0) return new Int32Array(0)
	const size = Math.max(1, Math.ceil(fraction * n))
	const to = Math.max(size, n - step * size)
	const from = Math.max(0, to - size)
	return sorted.subarray(from, to)
}

/** How many windows of `fraction` fit down an ordering of `n` pixels. */
export function windowCount(n: number, fraction: number): number {
	if (n === 0) return 0
	const size = Math.max(1, Math.ceil(fraction * n))
	return Math.ceil(n / size)
}

let scratchValues = new Float64Array(0)
let scratchSet = new Int32Array(0)
let scratchNext = new Int32Array(0)
function ensureScratch(size: number): void {
	if (scratchValues.length < size) {
		scratchValues = new Float64Array(size)
		scratchSet = new Int32Array(size)
		scratchNext = new Int32Array(size)
	}
}

/** The cascade pixel of a population; −1 for an empty one. */
export function cascadePixel(population: Int32Array | readonly number[], count: number, lab: Float64Array, rgb: Uint8Array): number {
	if (count <= 0) return -1
	ensureScratch(count)
	let size = count
	for (let i = 0; i < count; i += 1) scratchSet[i] = population[i]
	for (let channel = 0; channel < 3; channel += 1) {
		for (let i = 0; i < size; i += 1) scratchValues[i] = lab[scratchSet[i] * 3 + channel]
		const sorted = Float64Array.from(scratchValues.subarray(0, size)).sort()
		const median = sorted[Math.floor((size - 1) / 2)]
		let kept = 0
		for (let i = 0; i < size; i += 1) {
			if (lab[scratchSet[i] * 3 + channel] === median) {
				scratchNext[kept] = scratchSet[i]
				kept += 1
			}
		}
		for (let i = 0; i < kept; i += 1) scratchSet[i] = scratchNext[i]
		size = kept
	}
	let best = scratchSet[0]
	for (let i = 1; i < size; i += 1) {
		const candidate = scratchSet[i]
		const a = candidate * 3
		const b = best * 3
		if (
			rgb[a] < rgb[b] ||
			(rgb[a] === rgb[b] && (rgb[a + 1] < rgb[b + 1] || (rgb[a + 1] === rgb[b + 1] && rgb[a + 2] < rgb[b + 2])))
		) best = candidate
	}
	return best
}

export function clamp01(value: number): number {
	return value < 0 ? 0 : value > 1 ? 1 : value
}
