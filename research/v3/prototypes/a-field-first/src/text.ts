/**
 * Arm A — text detector, ported from P2 `tos/roles/text.ts` (arm-b §2.4 via P2, post-fix version,
 * `.worktrees/p2-tree` HEAD 2026-08-18) and adapted to Arm A's families (milestone 3).
 *
 * P2 reasons about tree nodes; here a "component" is a 4-connected piece of a family's union
 * support on the discovery raster. Everything after that is P2's, in P2's order: stroke width =
 * twice the lower median of the distance-transform ridge; components of one family grouped into
 * rows by centroid-y/height agreement; a row is text-shaped when ≥4 members agree in stroke width
 * (CV ≤ 0.4) and height (CV ≤ 0.35) and are near-collinear (≤ 0.15). Constants are P2's, tagged
 * `[INHERITED]` from `tos/roles/constants.ts`. P2's `extremalMember` publication rule is not
 * ported: a family already has one published colour, so the detector answers only "does this
 * family carry a text-shaped row, and how much of the image is it".
 */

import { edtSquared } from "./geometry.ts"

/** [INHERITED] P2 `TEXT_MIN_COMPONENTS` */
export const TEXT_MIN_COMPONENTS = 4
/** [INHERITED] P2 `STROKE_WIDTH_RIDGE_FACTOR` */
export const STROKE_WIDTH_RIDGE_FACTOR = 2
/** [INHERITED] P2 `TEXT_STROKE_WIDTH_CV` */
export const TEXT_STROKE_WIDTH_CV = 0.4
/** [INHERITED] P2 `TEXT_HEIGHT_CV` */
export const TEXT_HEIGHT_CV = 0.35
/** [INHERITED] P2 `TEXT_COLLINEARITY_CUT` */
export const TEXT_COLLINEARITY_CUT = 0.15
/** [INHERITED] P2 `TEXT_ROW_CENTROID_TOLERANCE` */
export const TEXT_ROW_CENTROID_TOLERANCE = 0.5

export type TextComponent = Readonly<{
	strokeWidth: number
	height: number
	centroidX: number
	centroidY: number
	areaFraction: number
}>

export type TextEvidence = Readonly<{
	components: number
	rows: number
	/** image fraction covered by the coherent rows' members */
	areaFraction: number
}>

export function lowerMedian(values: readonly number[]): number {
	if (values.length === 0) throw new Error("the lower median of an empty sample is not defined")
	const sorted = values.slice().sort((a, b) => a - b)
	return sorted[Math.floor((sorted.length - 1) / 2)]
}

export function strokeWidthFromDistanceField(squaredDistance: Float64Array, paddedWidth: number, paddedHeight: number): number {
	const ridge: number[] = []
	for (let y = 1; y < paddedHeight - 1; y += 1) {
		for (let x = 1; x < paddedWidth - 1; x += 1) {
			const index = y * paddedWidth + x
			const value = squaredDistance[index]
			if (value <= 0) continue
			let isRidge = true
			for (let dy = -1; dy <= 1 && isRidge; dy += 1) {
				for (let dx = -1; dx <= 1; dx += 1) {
					if (dx === 0 && dy === 0) continue
					if (squaredDistance[(y + dy) * paddedWidth + (x + dx)] > value) { isRidge = false; break }
				}
			}
			if (isRidge) ridge.push(Math.sqrt(value))
		}
	}
	if (ridge.length === 0) return 0
	return STROKE_WIDTH_RIDGE_FACTOR * lowerMedian(ridge)
}

function coefficientOfVariation(values: readonly number[]): number {
	if (values.length === 0) return Number.POSITIVE_INFINITY
	let mean = 0
	for (const v of values) mean += v
	mean /= values.length
	if (mean <= 0) return Number.POSITIVE_INFINITY
	let squared = 0
	for (const v of values) squared += (v - mean) ** 2
	return Math.sqrt(squared / values.length) / mean
}

function collinearity(points: readonly (readonly [number, number])[]): number {
	if (points.length < 2) return 0
	let meanX = 0, meanY = 0
	for (const [x, y] of points) { meanX += x; meanY += y }
	meanX /= points.length; meanY /= points.length
	let sxx = 0, syy = 0, sxy = 0
	for (const [x, y] of points) { const dx = x - meanX, dy = y - meanY; sxx += dx * dx; syy += dy * dy; sxy += dx * dy }
	const trace = sxx + syy
	const determinant = sxx * syy - sxy * sxy
	const discriminant = Math.sqrt(Math.max(0, (trace / 2) ** 2 - determinant))
	const major = trace / 2 + discriminant
	let dirX = sxy, dirY = major - sxx
	const norm = Math.hypot(dirX, dirY)
	if (norm === 0) { dirX = 1; dirY = 0 } else { dirX /= norm; dirY /= norm }
	let squared = 0, minAlong = Number.POSITIVE_INFINITY, maxAlong = Number.NEGATIVE_INFINITY
	for (const [x, y] of points) {
		const dx = x - meanX, dy = y - meanY
		const along = dx * dirX + dy * dirY
		const across = dx * -dirY + dy * dirX
		squared += across * across
		if (along < minAlong) minAlong = along
		if (along > maxAlong) maxAlong = along
	}
	const length = maxAlong - minAlong
	if (length <= 0) return 0
	return Math.sqrt(squared / points.length) / length
}

export function isCoherentRow(components: readonly TextComponent[], members: readonly number[]): boolean {
	if (members.length < TEXT_MIN_COMPONENTS) return false
	const strokes = members.map((i) => components[i].strokeWidth)
	if (strokes.some((v) => v <= 0)) return false
	if (coefficientOfVariation(strokes) > TEXT_STROKE_WIDTH_CV) return false
	if (coefficientOfVariation(members.map((i) => components[i].height)) > TEXT_HEIGHT_CV) return false
	return collinearity(members.map((i) => [components[i].centroidX, components[i].centroidY] as const)) <= TEXT_COLLINEARITY_CUT
}

/** P2's row linkage over one family's components; returns the coherent rows. */
export function coherentRows(components: readonly TextComponent[]): number[][] {
	if (components.length < TEXT_MIN_COMPONENTS) return []
	const members = components.map((_, i) => i).sort((a, b) =>
		components[a].centroidY - components[b].centroidY || components[a].centroidX - components[b].centroidX || a - b)
	const rows: number[][] = []
	let row: number[] = [members[0]]
	for (let p = 1; p < members.length; p += 1) {
		const previous = components[row[row.length - 1]]
		const current = components[members[p]]
		const smaller = Math.min(previous.height, current.height)
		const sameRow = smaller > 0 &&
			Math.abs(current.centroidY - previous.centroidY) <= TEXT_ROW_CENTROID_TOLERANCE * smaller &&
			Math.abs(current.height - previous.height) <= TEXT_HEIGHT_CV * smaller
		if (sameRow) row.push(members[p])
		else { rows.push(row); row = [members[p]] }
	}
	rows.push(row)
	return rows.filter((r) => isCoherentRow(components, r))
}

/**
 * Components of a support: every 4-connected piece, with stroke width from the distance
 * transform of its padded crop. Pieces under `minPixels` are skipped (ringing, single pixels).
 */
export function textComponentsOf(support: Uint8Array, width: number, height: number, minPixels = 4): TextComponent[] {
	const total = width * height
	const label = new Int32Array(total).fill(-1)
	const stack = new Int32Array(total)
	const out: TextComponent[] = []
	let next = 0
	for (let start = 0; start < total; start += 1) {
		if (support[start] !== 1 || label[start] !== -1) continue
		let top = 0
		stack[top++] = start
		label[start] = next
		const pixels: number[] = []
		while (top > 0) {
			const p = stack[--top]
			pixels.push(p)
			const x = p % width
			const y = (p - x) / width
			if (x > 0 && support[p - 1] === 1 && label[p - 1] === -1) { label[p - 1] = next; stack[top++] = p - 1 }
			if (x < width - 1 && support[p + 1] === 1 && label[p + 1] === -1) { label[p + 1] = next; stack[top++] = p + 1 }
			if (y > 0 && support[p - width] === 1 && label[p - width] === -1) { label[p - width] = next; stack[top++] = p - width }
			if (y < height - 1 && support[p + width] === 1 && label[p + width] === -1) { label[p + width] = next; stack[top++] = p + width }
		}
		next += 1
		const count = pixels.length
		if (count < minPixels) continue
		let minX = width, minY = height, maxX = -1, maxY = -1, sx = 0, sy = 0
		for (const p of pixels) {
			const x = p % width, y = (p - x) / width
			if (x < minX) minX = x
			if (x > maxX) maxX = x
			if (y < minY) minY = y
			if (y > maxY) maxY = y
			sx += x
			sy += y
		}
		const cw = maxX - minX + 3, ch = maxY - minY + 3
		const crop = new Uint8Array(cw * ch)
		for (const p of pixels) { const x = p % width, y = (p - x) / width; crop[(y - minY + 1) * cw + (x - minX + 1)] = 1 }
		const strokeWidth = strokeWidthFromDistanceField(edtSquared(crop, cw, ch), cw, ch)
		out.push({ strokeWidth, height: maxY - minY + 1, centroidX: sx / count, centroidY: sy / count, areaFraction: count / total })
	}
	return out
}

export function textEvidence(support: Uint8Array, width: number, height: number): TextEvidence {
	const components = textComponentsOf(support, width, height)
	const rows = coherentRows(components)
	let area = 0
	for (const row of rows) for (const i of row) area += components[i].areaFraction
	return { components: components.length, rows: rows.length, areaFraction: area }
}
