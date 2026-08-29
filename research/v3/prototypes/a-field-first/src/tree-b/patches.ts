/**
 * **Patches** — per lane, the partition of the image into "own pixels of the deepest retained shape
 * containing the pixel" (proposal §2.4).
 *
 * B-EDIT, recorded: the first cut took the **intersection** of the three lanes' partitions as the
 * canonical partition. On a black-title cover that shattered every glyph into hundreds of cells (the
 * chroma lanes see quantisation jitter on near-black pixels as bar-clearing contrast), so no glyph
 * patch had an interior and the text detector saw nothing. So: **each lane keeps its own partition**
 * — an L-lane glyph stays one patch with an interior — and the lanes meet only at the pigment level
 * (`pigments.ts` links patches of any lane by colour, then assigns each pixel to exactly one pigment,
 * so areas are never double-counted). Geometry (interior, inradius, stroke width) is measured on
 * **L-lane** patches, which is where P2's text detector ran and was validated.
 *
 * Per patch: lane, area, bounding box, centroid, persistence (bar units, from its lane), the colour
 * cloud over its own pixels, P2's bar-density representative (an exact triple), interior test,
 * and — for L-lane patches under the cost guard — inradius, thinness and stroke width.
 */

import { rgbToOkLab } from "../../../../src/contract/color.ts"
import type { OkLab, Rgb8 } from "../../../../src/contract/types.ts"
import { PATCH_DISTANCE_TRANSFORM_BUDGET, PATCH_DISTANCE_TRANSFORM_LIMIT } from "./arm-constants.ts"
import type { LaneTree } from "./lanes.ts"
import {
	distanceFieldOf,
	inradiusFromDistanceField,
	representativeColor,
	type ColorCloud,
	type DecodedImage,
} from "./pipeline.ts"
import type { Retention } from "./retention.ts"
import { strokeWidthFromDistanceField } from "./roles/text.ts"

export type Patch = {
	/** Unique across lanes. */
	readonly id: number
	/** 0 = L, 1 = a, 2 = b. */
	readonly lane: number
	/** Retained tree node (in its lane's tree) whose own pixels this patch is. */
	readonly node: number
	readonly area: number
	readonly areaFraction: number
	readonly minX: number
	readonly minY: number
	readonly maxX: number
	readonly maxY: number
	readonly centroidX: number
	readonly centroidY: number
	/** Persistence of the defining node, bar units (root: 0). */
	readonly persistenceBars: number
	readonly cloud: ColorCloud
	readonly repr: Rgb8
	readonly reprLab: OkLab
	readonly hasInterior: boolean
	/** Inradius in pixels, or null when not measured (chroma lane, or under the cost guard). */
	inradius: number | null
	/**
	 * Thinness in [0, 1]: `1 − min(1, 2·inradius/√area)`. A disc scores 0 (2·√(A/π)/√A = 1.128 → clamped);
	 * a stroke of width w and length ℓ scores `1 − √(w/ℓ)`. `[DERIVED]`, geometry only — the B-EDIT that
	 * fixes the proposal's inverted `inradius/√area`.
	 */
	thinness: number
	/** Twice the median ridge distance (P2 `roles/text.ts`), pixels; 0 when not measured. */
	strokeWidth: number
	readonly touchesBorder: boolean
}

export type LanePartition = Readonly<{ lane: number; patchOfPixel: Int32Array; firstId: number; count: number }>

export type Partition = Readonly<{
	patches: Patch[]
	lanes: readonly LanePartition[]
}>

export function buildPartition(image: DecodedImage, lanes: readonly LaneTree[], retentions: readonly Retention[]): Partition {
	const { width, height } = image
	const pixelCount = width * height
	const patches: Patch[] = []
	const lanePartitions: LanePartition[] = []
	let budget = PATCH_DISTANCE_TRANSFORM_BUDGET * pixelCount

	for (let laneIndex = 0; laneIndex < lanes.length; laneIndex += 1) {
		const tree = lanes[laneIndex].tree
		const retention = retentions[laneIndex]
		const firstId = patches.length

		// Patch index per retained node, in retained (ascending id) order.
		const indexOfNode = new Int32Array(tree.nodeCount).fill(-1)
		retention.retained.forEach((node, index) => (indexOfNode[node] = index))
		const count = retention.retained.length
		const patchOfPixel = new Int32Array(pixelCount)
		const area = new Int32Array(count)
		const minX = new Int32Array(count).fill(width)
		const minY = new Int32Array(count).fill(height)
		const maxX = new Int32Array(count).fill(-1)
		const maxY = new Int32Array(count).fill(-1)
		const sumX = new Float64Array(count)
		const sumY = new Float64Array(count)
		const touches = new Uint8Array(count)
		// (patch, colour) pairs sorted once, then run-length counted — far cheaper than a Map per patch
		// updated per pixel (which was 44 s at 1280²).
		const pairs = new Float64Array(pixelCount)
		for (let y = 0; y < height; y += 1) {
			for (let x = 0; x < width; x += 1) {
				const pixel = y * width + x
				const local = indexOfNode[retention.retainedAncestor[tree.nodeOfPixel[pixel]]]
				patchOfPixel[pixel] = firstId + local
				area[local] += 1
				if (x < minX[local]) minX[local] = x
				if (x > maxX[local]) maxX[local] = x
				if (y < minY[local]) minY[local] = y
				if (y > maxY[local]) maxY[local] = y
				sumX[local] += x
				sumY[local] += y
				if (x === 0 || y === 0 || x === width - 1 || y === height - 1) touches[local] = 1
				pairs[pixel] = local * 16777216 + image.packed[pixel]
			}
		}
		pairs.sort()
		// Run-length the sorted pairs straight into per-patch clouds (colours ascend within a patch,
		// which is the order `cloudFromCounts` produces) — no Map per patch.
		const cloudColors: number[][] = Array.from({ length: count }, () => [])
		const cloudCounts: number[][] = Array.from({ length: count }, () => [])
		for (let i = 0; i < pixelCount; ) {
			const value = pairs[i]
			let j = i + 1
			while (j < pixelCount && pairs[j] === value) j += 1
			const local = Math.floor(value / 16777216)
			cloudColors[local].push(value - local * 16777216)
			cloudCounts[local].push(j - i)
			i = j
		}
		const cloudOf = (local: number): ColorCloud => ({
			colors: Int32Array.from(cloudColors[local]),
			counts: Int32Array.from(cloudCounts[local]),
			total: area[local],
		})

		// Interior test in one pass.
		const interior = new Uint8Array(count)
		for (let y = 1; y < height - 1; y += 1) {
			for (let x = 1; x < width - 1; x += 1) {
				const pixel = y * width + x
				const id = patchOfPixel[pixel]
				const local = id - firstId
				if (interior[local] === 1) continue
				if (patchOfPixel[pixel - 1] === id && patchOfPixel[pixel + 1] === id && patchOfPixel[pixel - width] === id && patchOfPixel[pixel + width] === id) interior[local] = 1
			}
		}

		for (let local = 0; local < count; local += 1) {
			if (area[local] === 0) {
				// A retained node with no own pixels (a pure branch point) still needs a patch record so
				// ids stay dense; it has no colour and is never a pigment member.
				patches.push({
					id: firstId + local,
					lane: laneIndex,
					node: retention.retained[local],
					area: 0,
					areaFraction: 0,
					minX: 0,
					minY: 0,
					maxX: -1,
					maxY: -1,
					centroidX: 0,
					centroidY: 0,
					persistenceBars: retention.persistenceBars[retention.retained[local]],
					cloud: { colors: new Int32Array(0), counts: new Int32Array(0), total: 0 },
					repr: [0, 0, 0],
					reprLab: [0, 0, 0],
					hasInterior: false,
					inradius: null,
					thinness: 0,
					strokeWidth: 0,
					touchesBorder: false,
				})
				continue
			}
			const cloud = cloudOf(local)
			const repr = representativeColor(cloud)
			patches.push({
				id: firstId + local,
				lane: laneIndex,
				node: retention.retained[local],
				area: area[local],
				areaFraction: area[local] / pixelCount,
				minX: minX[local],
				minY: minY[local],
				maxX: maxX[local],
				maxY: maxY[local],
				centroidX: sumX[local] / area[local],
				centroidY: sumY[local] / area[local],
				persistenceBars: retention.persistenceBars[retention.retained[local]],
				cloud,
				repr,
				reprLab: rgbToOkLab(repr),
				hasInterior: interior[local] === 1,
				inradius: null,
				thinness: 0,
				strokeWidth: 0,
				touchesBorder: touches[local] === 1,
			})
		}

		// Distance transforms: L lane only, largest first, under the count limit and the work budget.
		if (laneIndex === 0) {
			const order: number[] = []
			for (let local = 0; local < count; local += 1) if (area[local] > 0) order.push(local)
			order.sort((first, second) => area[second] - area[first] || first - second)
			for (let rank = 0; rank < order.length && rank < PATCH_DISTANCE_TRANSFORM_LIMIT; rank += 1) {
				const patch = patches[firstId + order[rank]]
				const boxWidth = patch.maxX - patch.minX + 1
				const boxHeight = patch.maxY - patch.minY + 1
				const boxArea = boxWidth * boxHeight
				if (boxArea > budget) continue
				budget -= boxArea
				const mask = new Uint8Array(boxArea)
				for (let y = 0; y < boxHeight; y += 1) {
					const row = (patch.minY + y) * width + patch.minX
					for (let x = 0; x < boxWidth; x += 1) if (patchOfPixel[row + x] === patch.id) mask[y * boxWidth + x] = 1
				}
				const field = distanceFieldOf(mask, boxWidth, boxHeight)
				const inradius = inradiusFromDistanceField(field)
				patch.inradius = inradius
				patch.thinness = 1 - Math.min(1, (2 * inradius) / Math.sqrt(patch.area))
				patch.strokeWidth = strokeWidthFromDistanceField(field.squared, field.width, field.height)
			}
		}

		lanePartitions.push({ lane: laneIndex, patchOfPixel, firstId, count })
	}

	return { patches, lanes: lanePartitions }
}
