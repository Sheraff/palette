/**
 * **Marks — the figure's components, read as tree shapes** (B-EDIT, recorded).
 *
 * Two attempts preceded this one, both recorded because the failure is informative:
 *
 *  - *Own-pixel patches.* On a black-title cover the glyphs come out of the tree as hundreds of
 *    tiny own-pixel cells (JPEG noise near black crosses the dark-neutral bar, 0.0093, at ~2.4
 *    L-levels) spread over five near-black pigments the bar keeps apart. No cell had an interior;
 *    the text detector saw nothing.
 *  - *Connected components of the figure mask per single-linkage colour family.* Consecutive
 *    near-black triples are each ≥ one bar apart, so families did not chain either.
 *
 * What P2 validated (text-led fg 16/20) used **shapes**: a glyph is one node of the tree whose
 * *shape* (subtree, holes filled) is the whole glyph, whatever its own-pixel cells look like, with
 * one representative colour — the bar-density mode of the shape's cloud. So marks here are P2's
 * components, on this arm's retained set:
 *
 *  1. a **component** is a retained L-lane node, not on the canvas chain and below the field size,
 *     with no retained descendant whose shape covers at least `COMPONENT_CHAIN_AREA_AGREEMENT` of
 *     its own shape area (P2's chain collapse, `[UNCALIBRATED]` 0.8 — inherited, not re-derived);
 *  2. its mask is its shape; its colour is the bar-density representative of the shape's cloud;
 *  3. per component: area, bbox, centroid, interior, and under the distance-transform budget its
 *     inradius, thinness and stroke width;
 *  4. for the text detector, components are clustered by **single linkage at the bar** over their
 *     representatives (P2's `clusterByBar`) — a colour cluster, used for row grouping only;
 *  5. each component is credited to the pigment owning most of its pixels; pigments' ink, shape
 *     count and figure-side interior are recomputed from components.
 */

import { okLabDistance, rgbToOkLab } from "../../../../src/contract/color.ts"
import type { OkLab, Rgb8 } from "../../../../src/contract/types.ts"
import { PATCH_DISTANCE_TRANSFORM_BUDGET, PATCH_DISTANCE_TRANSFORM_LIMIT } from "./arm-constants.ts"
import type { Canvas } from "./canvas.ts"
import { FIELD_AREA_FRACTION, LARGEST_SAME_COLOR_BAR } from "./constants.ts"
import { regionBarOfLab } from "./fast-bar.ts"
import type { Pigment } from "./pigments.ts"
import {
	distanceFieldOf,
	eulerTour,
	inradiusFromDistanceField,
	representativeColor,
	type ColorCloud,
	type DecodedImage,
} from "./pipeline.ts"
import type { Retention } from "./retention.ts"
import { COMPONENT_CHAIN_AREA_AGREEMENT } from "./roles/constants.ts"
import { strokeWidthFromDistanceField, type TextComponent } from "./roles/text.ts"
import type { ShapeTree } from "./tree.ts"

export type Mark = {
	readonly id: number
	/** The L-tree node whose shape this is. */
	readonly node: number
	/** Colour cluster for row grouping (single linkage at the bar over component reprs). */
	cluster: number
	/** Pigment owning most of the shape's pixels. */
	readonly pigment: number
	readonly area: number
	readonly minX: number
	readonly minY: number
	readonly maxX: number
	readonly maxY: number
	readonly centroidX: number
	readonly centroidY: number
	readonly hasInterior: boolean
	inradius: number | null
	thinness: number
	strokeWidth: number
	readonly repr: Rgb8
	readonly reprLab: OkLab
}

export type Marks = Readonly<{ marks: Mark[]; clusterCount: number }>

export function buildMarks(
	image: DecodedImage,
	lTree: ShapeTree,
	retention: Retention,
	canvas: Canvas,
	pigments: Pigment[],
	pigmentOfPixel: Int32Array,
): Marks {
	const { width, height } = image
	const pixelCount = width * height
	const tour = eulerTour(lTree, canvas.children)
	const inside = (node: number, ancestor: number): boolean => tour.enter[ancestor] <= tour.enter[node] && tour.enter[node] < tour.exit[ancestor]

	// The canvas chain: the canvas node and its ancestors are fields, never components.
	const onChain = new Set<number>()
	for (let node = canvas.node; ; node = lTree.nodeParent[node]) {
		onChain.add(node)
		if (node === lTree.rootId) break
	}

	// Chain collapse: keep a retained node when no retained descendant covers ≥ agreement of its area.
	// Retained ids ascend with depth-first-ish flood order, so a descendant has a larger id; walk each
	// retained node's retained parent and mark the parent as "covered" when the ratio clears.
	const retainedSet = new Set(retention.retained)
	const covered = new Set<number>()
	for (const node of retention.retained) {
		if (node === lTree.rootId) continue
		let ancestor = lTree.nodeParent[node]
		while (!retainedSet.has(ancestor)) ancestor = lTree.nodeParent[ancestor]
		if (lTree.nodeSubtreeArea[node] >= COMPONENT_CHAIN_AREA_AGREEMENT * lTree.nodeSubtreeArea[ancestor]) covered.add(ancestor)
	}
	const fieldPixels = FIELD_AREA_FRACTION * pixelCount
	const componentNodes = retention.retained.filter(
		(node) => !onChain.has(node) && !covered.has(node) && lTree.nodeSubtreeArea[node] > 0 && lTree.nodeSubtreeArea[node] < fieldPixels,
	)

	// Shape clouds and pigment votes. A node's shape is the set of pixels whose deepest node lies in
	// its Euler interval, so after bucketing pixels by their node's *enter time* every shape is one
	// contiguous range — each component reads its range instead of every pixel walking its ancestors.
	const count = componentNodes.length
	const nodeByEnter = new Int32Array(lTree.nodeCount)
	for (let node = 0; node < lTree.nodeCount; node += 1) nodeByEnter[tour.enter[node]] = node
	// Counting sort of pixels by enter time of their node.
	const offsets = new Int32Array(lTree.nodeCount + 1)
	for (let pixel = 0; pixel < pixelCount; pixel += 1) offsets[tour.enter[lTree.nodeOfPixel[pixel]] + 1] += 1
	for (let i = 0; i < lTree.nodeCount; i += 1) offsets[i + 1] += offsets[i]
	const cursor = offsets.slice(0, lTree.nodeCount)
	const sortedPixels = new Int32Array(pixelCount)
	for (let pixel = 0; pixel < pixelCount; pixel += 1) {
		const slot = tour.enter[lTree.nodeOfPixel[pixel]]
		sortedPixels[cursor[slot]] = pixel
		cursor[slot] += 1
	}
	// Clouds by sorting each component's colours (no Map per component — memory at 3000²).
	const clouds: ColorCloud[] = []
	const pigmentVotes: Map<number, number>[] = []
	for (let index = 0; index < count; index += 1) {
		const node = componentNodes[index]
		const from = offsets[tour.enter[node]]
		const to = offsets[tour.exit[node]]
		const colors = new Int32Array(to - from)
		const votes = new Map<number, number>()
		for (let i = from; i < to; i += 1) {
			const pixel = sortedPixels[i]
			colors[i - from] = image.packed[pixel]
			const pigment = pigmentOfPixel[pixel]
			if (pigment !== -1) votes.set(pigment, (votes.get(pigment) ?? 0) + 1)
		}
		colors.sort()
		const distinct: number[] = []
		const tallies: number[] = []
		for (let i = 0; i < colors.length; ) {
			let j = i + 1
			while (j < colors.length && colors[j] === colors[i]) j += 1
			distinct.push(colors[i])
			tallies.push(j - i)
			i = j
		}
		clouds.push({ colors: Int32Array.from(distinct), counts: Int32Array.from(tallies), total: colors.length })
		pigmentVotes.push(votes)
	}

	const marks: Mark[] = componentNodes.map((node, id) => {
		const repr = representativeColor(clouds[id])
		let pigment = -1
		let best = -1
		for (const [candidate, votes] of pigmentVotes[id]) {
			if (votes > best || (votes === best && candidate < pigment)) {
				best = votes
				pigment = candidate
			}
		}
		return {
			id,
			node,
			cluster: -1,
			pigment,
			area: lTree.nodeSubtreeArea[node],
			minX: lTree.nodeMinX[node],
			minY: lTree.nodeMinY[node],
			maxX: lTree.nodeMaxX[node],
			maxY: lTree.nodeMaxY[node],
			centroidX: lTree.nodeCentroidX[node],
			centroidY: lTree.nodeCentroidY[node],
			hasInterior: false,
			inradius: null,
			thinness: 0,
			strokeWidth: 0,
			repr,
			reprLab: rgbToOkLab(repr),
		}
	})

	// Masks, interior, distance transforms — largest first, under the count limit and work budget.
	const order = marks.map((mark) => mark.id).sort((first, second) => marks[second].area - marks[first].area || first - second)
	let budget = PATCH_DISTANCE_TRANSFORM_BUDGET * pixelCount
	for (let rank = 0; rank < order.length; rank += 1) {
		const mark = marks[order[rank]]
		const boxWidth = mark.maxX - mark.minX + 1
		const boxHeight = mark.maxY - mark.minY + 1
		const boxArea = boxWidth * boxHeight
		if (boxArea > budget) continue
		budget -= boxArea
		const mask = new Uint8Array(boxArea)
		for (let y = 0; y < boxHeight; y += 1) {
			const row = (mark.minY + y) * width + mark.minX
			for (let x = 0; x < boxWidth; x += 1) if (inside(lTree.nodeOfPixel[row + x], mark.node)) mask[y * boxWidth + x] = 1
		}
		// Interior: a mask pixel whose four neighbours are inside (frame of the box counts as outside).
		let interior = false
		for (let y = 1; y < boxHeight - 1 && !interior; y += 1) {
			for (let x = 1; x < boxWidth - 1; x += 1) {
				const i = y * boxWidth + x
				if (mask[i] === 1 && mask[i - 1] === 1 && mask[i + 1] === 1 && mask[i - boxWidth] === 1 && mask[i + boxWidth] === 1) {
					interior = true
					break
				}
			}
		}
		;(mark as { hasInterior: boolean }).hasInterior = interior
		if (rank >= PATCH_DISTANCE_TRANSFORM_LIMIT) continue
		const distances = distanceFieldOf(mask, boxWidth, boxHeight)
		const inradius = inradiusFromDistanceField(distances)
		mark.inradius = inradius
		mark.thinness = 1 - Math.min(1, (2 * inradius) / Math.sqrt(mark.area))
		mark.strokeWidth = strokeWidthFromDistanceField(distances.squared, distances.width, distances.height)
	}

	// Colour clusters over component representatives: single linkage at the bar (P2 `clusterByBar`),
	// run over **distinct representative triples** (B-EDIT, cost: at 1024² tens of thousands of
	// near-black marks share a few hundred triples; linking marks pairwise was 150 s of a 182 s run).
	const tripleOf = new Map<number, number>()
	const triples: number[] = []
	const tripleLabs: OkLab[] = []
	const tripleOfMark = new Int32Array(count)
	for (const mark of marks) {
		const key = (mark.repr[0] << 16) | (mark.repr[1] << 8) | mark.repr[2]
		let t = tripleOf.get(key)
		if (t === undefined) {
			t = triples.length
			tripleOf.set(key, t)
			triples.push(key)
			tripleLabs.push(mark.reprLab)
		}
		tripleOfMark[mark.id] = t
	}
	const tcount = triples.length
	const parent = new Int32Array(tcount)
	for (let i = 0; i < tcount; i += 1) parent[i] = i
	const find = (i: number): number => {
		let root = i
		while (parent[root] !== root) root = parent[root]
		while (parent[i] !== root) {
			const next = parent[i]
			parent[i] = root
			i = next
		}
		return root
	}
	const cell = LARGEST_SAME_COLOR_BAR
	const buckets = new Map<string, number[]>()
	const keyOf = (lab: OkLab): string => `${Math.floor(lab[0] / cell)},${Math.floor(lab[1] / cell)},${Math.floor(lab[2] / cell)}`
	for (let i = 0; i < tcount; i += 1) {
		const key = keyOf(tripleLabs[i])
		const bucket = buckets.get(key)
		if (bucket === undefined) buckets.set(key, [i])
		else bucket.push(i)
	}
	const tripleBar = tripleLabs.map((lab) => regionBarOfLab(lab))
	for (let i = 0; i < tcount; i += 1) {
		const lab = tripleLabs[i]
		const baseL = Math.floor(lab[0] / cell)
		const baseA = Math.floor(lab[1] / cell)
		const baseB = Math.floor(lab[2] / cell)
		for (let dl = -1; dl <= 1; dl += 1) {
			for (let da = -1; da <= 1; da += 1) {
				for (let db = -1; db <= 1; db += 1) {
					const bucket = buckets.get(`${baseL + dl},${baseA + da},${baseB + db}`)
					if (bucket === undefined) continue
					for (const j of bucket) {
						if (j <= i) continue
						if (okLabDistance(lab, tripleLabs[j]) < Math.max(tripleBar[i], tripleBar[j])) {
							const a = find(i)
							const b = find(j)
							if (a !== b) parent[Math.max(a, b)] = Math.min(a, b)
						}
					}
				}
			}
		}
	}
	const clusterIds = new Map<number, number>()
	for (const mark of marks) {
		const root = find(tripleOfMark[mark.id])
		let id = clusterIds.get(root)
		if (id === undefined) {
			id = clusterIds.size
			clusterIds.set(root, id)
		}
		mark.cluster = id
	}

	// Pigment attributes from marks: ink, shapes, interior (figure side).
	const ink = new Float64Array(pigments.length)
	const shapes = new Int32Array(pigments.length)
	const hasInterior = new Uint8Array(pigments.length)
	for (const mark of marks) {
		if (mark.pigment === -1) continue
		ink[mark.pigment] += (mark.area / pixelCount) * mark.thinness
		shapes[mark.pigment] += 1
		if (mark.hasInterior) hasInterior[mark.pigment] = 1
	}
	for (const pigment of pigments) {
		const mutable = pigment as { inkFraction: number; shapes: number; hasInterior: boolean }
		mutable.inkFraction = ink[pigment.id]
		mutable.shapes = shapes[pigment.id]
		mutable.hasInterior = pigment.hasInterior || hasInterior[pigment.id] === 1
	}

	return { marks, clusterCount: clusterIds.size }
}

/** Text components for P2's detector: one per mark with a measured stroke width and an interior. */
export function textComponentsOf(marks: Marks, pixelCount: number): TextComponent[] {
	const components: TextComponent[] = []
	for (const mark of marks.marks) {
		if (mark.strokeWidth <= 0 || !mark.hasInterior) continue
		components.push({
			nodeId: mark.id,
			clusterId: mark.cluster,
			strokeWidth: mark.strokeWidth,
			height: mark.maxY - mark.minY + 1,
			centroidX: mark.centroidX,
			centroidY: mark.centroidY,
			areaFraction: mark.area / pixelCount,
			repr: mark.repr,
		})
	}
	components.sort((first, second) => second.areaFraction - first.areaFraction || first.nodeId - second.nodeId)
	return components
}

/**
 * The pigments a set of text groups licenses for the foreground seat: the pigments of the groups'
 * **member components** (the coherent rows), not of every mark sharing the cluster's colour.
 * B-EDIT (milestone 2): the cluster-wide reading licensed every figure pigment on 20/20 demo covers
 * and made T2 inert.
 */
export function textPigmentsOf(marks: Marks, groups: readonly { members: readonly number[] }[], components: readonly TextComponent[]): number[] {
	const pigments = new Set<number>()
	for (const group of groups) for (const index of group.members) {
		const mark = marks.marks[components[index].nodeId]
		if (mark && mark.pigment !== -1) pigments.add(mark.pigment)
	}
	return [...pigments].sort((a, b) => a - b)
}
