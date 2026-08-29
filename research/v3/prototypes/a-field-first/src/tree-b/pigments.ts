/**
 * **Pigments — the unit of decision** (proposal §2.5). A pigment is one artwork colour: an exact
 * publishable triple plus every patch (of any lane) that carries it, with attributes that are
 * **sums** over the pixels it finally owns.
 *
 * ## Linkage, and why it is not the proposal's leader linkage (B-EDIT)
 *
 * The proposal built pigments by leader linkage in descending `area + ink` order. The build review
 * (§tree-first 1) is right that this is order-dependent on a continuous float — the exact shape of
 * P2's 82% `c-winner` failure. So the partition here is **sorted-edge, leader-anchored linkage** over
 * the distinct representative triples:
 *
 *  1. candidate pairs are every two triples that could be within any regional bar (bucketed on an
 *     OKLab grid at the largest bar, 27-cell neighbourhood — exact, not approximate);
 *  2. pairs are visited in ascending `distance / sameColorBar(pair)`, ties on the packed triples;
 *  3. two clusters merge when their **leaders** (largest summed area; ties: lower packed triple) are
 *     within the bar of each other. Every member is within a bar of its leader, so a pigment's
 *     diameter is at most two bars.
 *
 * The result depends on the input only through the pairwise ratios and the leader rule, and on the
 * visiting order only at exact ties, which the packed-triple rule settles. The residual sensitivity
 * (a ratio crossing 1 under noise) is what the churn falsifier measures.
 *
 * ## One pixel, one pigment
 *
 * Three lanes give three partitions, so a pixel sits in up to three patches. After linkage every
 * pixel is assigned to exactly **one** pigment: of the three candidates (its L, a and b patches'
 * pigments) the one whose colour is nearest the pixel's own, ties to L then a then b. Areas, figure
 * and canvas fractions are then exact sums over owned pixels. Geometry (ink, stroke) stays with the
 * L-lane patches.
 */

import { okLabDistance, rgbToOkLab } from "../../../../src/contract/color.ts"
import type { OkLab, Rgb8 } from "../../../../src/contract/types.ts"
import { LARGEST_SAME_COLOR_BAR } from "./constants.ts"
import { regionBarOfLab } from "./fast-bar.ts"
import type { Partition, Patch } from "./patches.ts"
import { unpack, type DecodedImage } from "./pipeline.ts"

export type Pigment = {
	readonly id: number
	/** Member patch ids, all lanes, ascending. */
	readonly patchIds: number[]
	readonly repr: Rgb8
	readonly reprLab: OkLab
	/** Owned pixels as a fraction of the image (exact, one pixel one pigment). */
	areaFraction: number
	/** Number of L-lane member patches. */
	readonly shapes: number
	/** Σ area × thinness over L-lane members, as a fraction of the image. */
	readonly inkFraction: number
	/** Max member persistence, bar units. */
	readonly persistenceBars: number
	readonly hasInterior: boolean
	readonly touchesBorder: boolean
	/** Fraction of owned pixels lying in figure (not field-explained) — set by `field.ts`. */
	figureFraction: number
	/** Fraction of owned pixels inside the canvas subtree — set by `field.ts`. */
	canvasFraction: number
}

export type PigmentMap = Readonly<{ pigments: Pigment[]; pigmentOfPixel: Int32Array }>

function packed(rgb: Rgb8): number {
	return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
}

export function buildPigments(image: DecodedImage, partition: Partition): PigmentMap {
	const patches = partition.patches.filter((patch) => patch.area > 0)
	const cell = LARGEST_SAME_COLOR_BAR

	// Linkage runs over distinct representative triples, not over patches.
	const nodeOfTriple = new Map<number, number>()
	const tripleNodes: number[] = []
	const nodeLab: OkLab[] = []
	const nodePatches: Patch[][] = []
	for (const patch of patches) {
		const key = packed(patch.repr)
		let node = nodeOfTriple.get(key)
		if (node === undefined) {
			node = tripleNodes.length
			nodeOfTriple.set(key, node)
			tripleNodes.push(key)
			nodeLab.push(patch.reprLab)
			nodePatches.push([])
		}
		nodePatches[node].push(patch)
	}
	const m = tripleNodes.length
	const nodeBar = nodeLab.map((lab) => regionBarOfLab(lab))
	const nodeArea = nodePatches.map((group) => group.reduce((sum, patch) => sum + patch.area, 0))

	const buckets = new Map<string, number[]>()
	const keyOf = (lab: OkLab): string => `${Math.floor(lab[0] / cell)},${Math.floor(lab[1] / cell)},${Math.floor(lab[2] / cell)}`
	for (let i = 0; i < m; i += 1) {
		const key = keyOf(nodeLab[i])
		const bucket = buckets.get(key)
		if (bucket === undefined) buckets.set(key, [i])
		else bucket.push(i)
	}

	type Edge = { i: number; j: number; ratio: number }
	const edges: Edge[] = []
	for (let i = 0; i < m; i += 1) {
		const lab = nodeLab[i]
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
						const ratio = okLabDistance(lab, nodeLab[j]) / Math.max(nodeBar[i], nodeBar[j])
						if (ratio < 1) edges.push({ i, j, ratio })
					}
				}
			}
		}
	}
	edges.sort((first, second) => first.ratio - second.ratio || tripleNodes[first.i] - tripleNodes[second.i] || tripleNodes[first.j] - tripleNodes[second.j])

	const clusterOf = new Int32Array(m)
	const members: number[][] = []
	const leader = new Int32Array(m)
	for (let i = 0; i < m; i += 1) {
		clusterOf[i] = i
		members.push([i])
		leader[i] = i
	}
	const within = (i: number, j: number): boolean => okLabDistance(nodeLab[i], nodeLab[j]) < Math.max(nodeBar[i], nodeBar[j])
	for (const edge of edges) {
		const a = clusterOf[edge.i]
		const b = clusterOf[edge.j]
		if (a === b) continue
		if (!within(leader[a], leader[b])) continue
		const [keep, drop] = a < b ? [a, b] : [b, a]
		for (const i of members[drop]) clusterOf[i] = keep
		members[keep].push(...members[drop])
		members[drop] = []
		const la = leader[keep]
		const lb = leader[drop]
		if (nodeArea[lb] > nodeArea[la] || (nodeArea[lb] === nodeArea[la] && tripleNodes[lb] < tripleNodes[la])) leader[keep] = lb
	}

	// Groups of patches, numbered by their smallest patch id; the pigment colour is its leader triple.
	const groups: { patches: Patch[]; leader: number }[] = []
	for (let cluster = 0; cluster < m; cluster += 1) {
		if (members[cluster].length === 0) continue
		const group = members[cluster].flatMap((node) => nodePatches[node]).sort((x, y) => x.id - y.id)
		groups.push({ patches: group, leader: leader[cluster] })
	}
	groups.sort((first, second) => first.patches[0].id - second.patches[0].id)

	const pigmentOfPatch = new Int32Array(partition.patches.length).fill(-1)
	const pigments: Pigment[] = groups.map((group, id) => {
		let ink = 0
		let persistence = 0
		let interior = false
		let border = false
		let shapes = 0
		for (const patch of group.patches) {
			pigmentOfPatch[patch.id] = id
			if (patch.lane === 0) {
				shapes += 1
				ink += patch.areaFraction * patch.thinness
			}
			if (patch.persistenceBars > persistence) persistence = patch.persistenceBars
			if (patch.hasInterior) interior = true
			if (patch.touchesBorder) border = true
		}
		const repr = unpack(tripleNodes[group.leader])
		return {
			id,
			patchIds: group.patches.map((patch) => patch.id),
			repr,
			reprLab: nodeLab[group.leader],
			areaFraction: 0,
			shapes,
			inkFraction: ink,
			persistenceBars: persistence,
			hasInterior: interior,
			touchesBorder: border,
			figureFraction: 0,
			canvasFraction: 0,
		}
	})

	// One pixel, one pigment.
	const pixelCount = image.width * image.height
	const pigmentOfPixel = new Int32Array(pixelCount)
	const owned = new Int32Array(pigments.length)
	for (let pixel = 0; pixel < pixelCount; pixel += 1) {
		const lab: OkLab = [image.lab[pixel * 3], image.lab[pixel * 3 + 1], image.lab[pixel * 3 + 2]]
		let best = -1
		let bestDistance = Number.POSITIVE_INFINITY
		for (const lane of partition.lanes) {
			const pigment = pigmentOfPatch[lane.patchOfPixel[pixel]]
			if (pigment === -1) continue
			const distance = okLabDistance(lab, pigments[pigment].reprLab)
			if (distance < bestDistance) {
				bestDistance = distance
				best = pigment
			}
		}
		pigmentOfPixel[pixel] = best
		if (best !== -1) owned[best] += 1
	}
	for (const pigment of pigments) pigment.areaFraction = owned[pigment.id] / pixelCount

	return { pigments, pigmentOfPixel }
}
