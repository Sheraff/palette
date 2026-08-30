/**
 * **Regions and pigments, from the masks.**
 *
 * One pass turns the oracle's masks into (a) the **residual** — the image minus subject, text and
 * badge pixels — and (b) the arm's unit of decision, a **pigment**: one exact artwork triple with
 * the pixels that carry it, tagged with the concept group it came from.
 *
 * **The residual is not the background.** `oracle/sam/RESIDUAL_PURITY_VERDICT.md` measured exactly
 * that claim (R-3) and did not adopt it, twice: stratum-reweighted pure-field 0.24 in round 1 and
 * 0.40–0.56 in round 2 against a pre-registered 0.75 bar, with the reviewer describing typical
 * residuals as *"mostly field with a flame/caption left in it"*. So this file does **not** hand the
 * seating a background; it hands the field reader a **field-enriched pixel population** and lets
 * Arm B's own machinery decide flat / two-block / ramp and which colours are bg and surface. In
 * particular this file no longer asserts that a residual pigment is field: `figureFraction` and
 * `canvasFraction` are left at 0 here and **written by `field.ts` from the fit's own residuals**, so
 * a caption the subtraction missed is still figure to the machinery that has to publish.
 *
 * Two O-EDITs against Arm B's pigment, both recorded rather than argued:
 *
 *  1. **A pigment never spans two groups.** Arm B's pigment is one colour anywhere in the image;
 *     here the same hex inside a text mask and inside the residual is two pigments. The whole point of
 *     the experiment is that the *provenance* of a colour decides its role, so provenance cannot be
 *     summed away.
 *  2. **No persistence, no ink.** Both are tree statistics and there is no tree. `persistenceBars`
 *     carries a stand-in — the pigment's OKLab distance to the residual's largest colour, in bar
 *     units, which is what "this colour stands apart from what surrounds it" means without a tree —
 *     and `inkFraction` is 0, so Arm B's T5 prominence degenerates to area. Recorded in `STATE.md`.
 */

import { colorFromRgb, okLabDistance, rgbToOkLab, sameColorBar } from "../../../src/contract/color.ts"
import type { OkLab, Rgb8 } from "../../../src/contract/types.ts"
import { GROUP_PRECEDENCE, RESIDUAL_EXCLUDED, groupOf, type ConceptGroup } from "./concepts.ts"
import { LARGEST_SAME_COLOR_BAR } from "./constants.ts"
import { regionBarOfLab } from "./fast-bar.ts"
import { decodeMask, passesCut, type MaskedCover, type MaskRegion } from "./masks.ts"
import { cloudFromCounts, packOf, representativeColor, unpack, type DecodedImage } from "./pipeline.ts"
import { RESIDUAL_MIN_FRACTION, MAX_CLOUD_COLORS, MAX_PIGMENTS_PER_GROUP, MIN_PIGMENT_AREA_FRACTION } from "./oracle-constants.ts"

export type PigmentGroup = ConceptGroup | "residual"

export type Pigment = {
	readonly id: number
	readonly group: PigmentGroup
	readonly repr: Rgb8
	readonly reprLab: OkLab
	/** Owned pixels as a fraction of the image (exact; one pixel, one pigment). */
	areaFraction: number
	/** O-EDIT: always 0 — this arm has no shapes, so Arm B's ink term is absent, not estimated. */
	readonly inkFraction: number
	/** O-EDIT: distance to the residual's largest colour in bar units, standing in for persistence. */
	persistenceBars: number
	readonly hasInterior: boolean
	/** Set by `field.ts`. */
	figureFraction: number
	canvasFraction: number
	/** Area of this pigment's pixels that a `text` mask owns, as an image fraction. */
	readonly textAreaFraction: number
	/** The largest single mask instance (by its own area) that contributed pixels to this pigment. */
	readonly largestMaskAreaFraction: number
	/** Distinct concept labels of the masks that contributed pixels. */
	readonly labels: readonly string[]
}

export type RegionReading = Readonly<{
	/** Per pixel, 1 when the pixel survives the subtraction (image minus subject ∪ text ∪ badge). */
	residualMask: Uint8Array
	residualFraction: number
	/** Per pixel, the concept group that owns it (`scene` and unclaimed pixels fall to the residual). */
	groupOfPixel: Uint8Array
	pigments: Pigment[]
	pigmentOfPixel: Int32Array
	diagnostics: Readonly<{
		regionsUsed: number
		regionsDropped: number
		residualRelaxation: "none" | "subject-returned" | "whole-image"
		textMasksFired: number
		areaByGroup: Readonly<Record<string, number>>
		labelsByGroup: Readonly<Record<string, string[]>>
	}>
}>

const GROUP_INDEX: Readonly<Record<PigmentGroup, number>> = { text: 0, badge: 1, subject: 2, scene: 3, residual: 4 }
const RESIDUAL_INDEX = GROUP_INDEX.residual

/** Leader linkage over distinct triples, visited in descending pixel count (ties: lower packed). */
function clusterColors(counts: Map<number, number>): Map<number, number> {
	const colors = [...counts.keys()].sort((first, second) => (counts.get(second) ?? 0) - (counts.get(first) ?? 0) || first - second)
	const cell = LARGEST_SAME_COLOR_BAR
	const buckets = new Map<string, number[]>()
	const leaderLab: OkLab[] = []
	const leaderBar: number[] = []
	const leaderColor: number[] = []
	const clusterOf = new Map<number, number>()
	const keyOf = (lab: OkLab, dl: number, da: number, db: number): string =>
		`${Math.floor(lab[0] / cell) + dl},${Math.floor(lab[1] / cell) + da},${Math.floor(lab[2] / cell) + db}`
	for (const color of colors) {
		const lab = rgbToOkLab(unpack(color))
		const bar = regionBarOfLab(lab)
		let best = -1
		let bestDistance = Number.POSITIVE_INFINITY
		for (let dl = -1; dl <= 1; dl += 1) for (let da = -1; da <= 1; da += 1) for (let db = -1; db <= 1; db += 1) {
			const bucket = buckets.get(keyOf(lab, dl, da, db))
			if (bucket === undefined) continue
			for (const leader of bucket) {
				const distance = okLabDistance(lab, leaderLab[leader])
				if (distance >= Math.max(bar, leaderBar[leader])) continue
				if (distance < bestDistance || (distance === bestDistance && leaderColor[leader] < leaderColor[best])) {
					bestDistance = distance
					best = leader
				}
			}
		}
		if (best === -1) {
			best = leaderLab.length
			leaderLab.push(lab)
			leaderBar.push(bar)
			leaderColor.push(color)
			const key = keyOf(lab, 0, 0, 0)
			const bucket = buckets.get(key)
			if (bucket === undefined) buckets.set(key, [best])
			else bucket.push(best)
		}
		clusterOf.set(color, best)
	}
	return clusterOf
}

/** Cost guard: the densest `MAX_CLOUD_COLORS` triples of a cluster stand for the whole cluster. */
function cappedCloud(counts: Map<number, number>): Map<number, number> {
	if (counts.size <= MAX_CLOUD_COLORS) return counts
	const entries = [...counts.entries()].sort((first, second) => second[1] - first[1] || first[0] - second[0]).slice(0, MAX_CLOUD_COLORS)
	return new Map(entries)
}

export function readRegions(image: DecodedImage, cover: MaskedCover): RegionReading {
	const { width, height } = image
	const pixelCount = width * height
	const used: MaskRegion[] = []
	let dropped = 0
	for (const region of cover.regions) {
		if (region.width !== width || region.height !== height) {
			dropped += 1
			continue
		}
		if (!passesCut(region, cover.cut)) {
			dropped += 1
			continue
		}
		used.push(region)
	}

	// Per-pixel group by precedence, and per-pixel largest owning mask area.
	const groupOfPixel = new Uint8Array(pixelCount).fill(RESIDUAL_INDEX)
	const textArea = new Uint8Array(pixelCount)
	const maskArea = new Float32Array(pixelCount)
	const labelsByGroup = new Map<string, Set<string>>()
	// Precedence: a later, more specific claim overwrites a less specific one.
	for (const group of [...GROUP_PRECEDENCE].reverse()) {
		for (const region of used) {
			if (groupOf(region.concept, region.label) !== group) continue
			const mask = decodeMask(region)
			const index = GROUP_INDEX[group]
			for (let pixel = 0; pixel < pixelCount; pixel += 1) {
				if (mask[pixel] === 0) continue
				groupOfPixel[pixel] = index
				if (group === "text") textArea[pixel] = 1
				if (region.areaFraction > maskArea[pixel]) maskArea[pixel] = region.areaFraction
			}
			const set = labelsByGroup.get(group) ?? new Set<string>()
			set.add(region.label)
			labelsByGroup.set(group, set)
		}
	}

	// The residual: everything the excluded groups do not claim. `scene` pixels stay in it.
	const excluded = new Set(RESIDUAL_EXCLUDED.map((group) => GROUP_INDEX[group]))
	const buildResidual = (drop: ReadonlySet<number>): { mask: Uint8Array; count: number } => {
		const mask = new Uint8Array(pixelCount)
		let count = 0
		for (let pixel = 0; pixel < pixelCount; pixel += 1) {
			if (drop.has(groupOfPixel[pixel])) continue
			mask[pixel] = 1
			count += 1
		}
		return { mask, count }
	}
	let relaxation: RegionReading["diagnostics"]["residualRelaxation"] = "none"
	let residual = buildResidual(excluded)
	if (residual.count < RESIDUAL_MIN_FRACTION * pixelCount) {
		// Relaxation 1: hand the subject back. A cover whose subject fills the frame (a face crop)
		// leaves nothing behind it, and the field reader still needs a population to fit.
		relaxation = "subject-returned"
		const smaller = new Set([...excluded].filter((index) => index !== GROUP_INDEX.subject))
		residual = buildResidual(smaller)
	}
	if (residual.count < RESIDUAL_MIN_FRACTION * pixelCount) {
		relaxation = "whole-image"
		residual = buildResidual(new Set<number>())
	}

	// Pigments, per group, over that group's own pixels.
	const countsByGroup = new Map<number, Map<number, number>>()
	const groupSlotOfPixel = new Int32Array(pixelCount)
	for (let pixel = 0; pixel < pixelCount; pixel += 1) {
		const slot = residual.mask[pixel] === 1 ? RESIDUAL_INDEX : groupOfPixel[pixel]
		groupSlotOfPixel[pixel] = slot
		let counts = countsByGroup.get(slot)
		if (counts === undefined) {
			counts = new Map<number, number>()
			countsByGroup.set(slot, counts)
		}
		counts.set(image.packed[pixel], (counts.get(image.packed[pixel]) ?? 0) + 1)
	}

	const pigments: Pigment[] = []
	const pigmentOfPixel = new Int32Array(pixelCount).fill(-1)
	const groupName = (slot: number): PigmentGroup => (Object.keys(GROUP_INDEX) as PigmentGroup[]).find((key) => GROUP_INDEX[key] === slot) as PigmentGroup
	const clusterKeyToPigment = new Map<string, number>()
	const clusterCache = new Map<number, Map<number, number>>()
	for (const [slot, counts] of [...countsByGroup.entries()].sort((first, second) => first[0] - second[0])) {
		const clusterOf = clusterColors(counts)
		clusterCache.set(slot, clusterOf)
		const members = new Map<number, Map<number, number>>()
		for (const [color, count] of counts) {
			const cluster = clusterOf.get(color) as number
			let bucket = members.get(cluster)
			if (bucket === undefined) {
				bucket = new Map<number, number>()
				members.set(cluster, bucket)
			}
			bucket.set(color, count)
		}
		const ranked = [...members.entries()]
			.map(([cluster, bucket]) => ({ cluster, bucket, area: [...bucket.values()].reduce((sum, value) => sum + value, 0) }))
			.sort((first, second) => second.area - first.area || first.cluster - second.cluster)
			.filter((entry) => entry.area >= MIN_PIGMENT_AREA_FRACTION * pixelCount)
			.slice(0, MAX_PIGMENTS_PER_GROUP)
		for (const entry of ranked) {
			const repr = representativeColor(cloudFromCounts(cappedCloud(entry.bucket)))
			const id = pigments.length
			clusterKeyToPigment.set(`${slot}:${entry.cluster}`, id)
			pigments.push({
				id,
				group: groupName(slot),
				repr,
				reprLab: rgbToOkLab(repr),
				areaFraction: entry.area / pixelCount,
				inkFraction: 0,
				persistenceBars: 0,
				hasInterior: false,
				// Written by `field.ts` from the fit's own residuals — never asserted here. R-3 is
				// not adopted, so "in the residual" is not a claim that a pigment is field.
				figureFraction: 0,
				canvasFraction: 0,
				textAreaFraction: 0,
				largestMaskAreaFraction: 0,
				labels: [...(labelsByGroup.get(groupName(slot)) ?? new Set<string>())].sort(),
			} as Pigment)
		}
	}

	// Per-pixel ownership + the two mask-derived sums the seating reads.
	const textSum = new Float64Array(pigments.length)
	const maskMax = new Float64Array(pigments.length)
	const interior = new Uint8Array(pigments.length)
	for (let pixel = 0; pixel < pixelCount; pixel += 1) {
		const slot = groupSlotOfPixel[pixel]
		const cluster = clusterCache.get(slot)?.get(image.packed[pixel])
		if (cluster === undefined) continue
		const id = clusterKeyToPigment.get(`${slot}:${cluster}`)
		if (id === undefined) continue
		pigmentOfPixel[pixel] = id
		if (textArea[pixel] === 1) textSum[id] += 1
		if (maskArea[pixel] > maskMax[id]) maskMax[id] = maskArea[pixel]
	}
	for (let y = 1; y < height - 1; y += 1) {
		for (let x = 1; x < width - 1; x += 1) {
			const pixel = y * width + x
			const id = pigmentOfPixel[pixel]
			if (id === -1 || interior[id] === 1) continue
			if (pigmentOfPixel[pixel - 1] === id && pigmentOfPixel[pixel + 1] === id && pigmentOfPixel[pixel - width] === id && pigmentOfPixel[pixel + width] === id) interior[id] = 1
		}
	}

	// The residual's largest colour anchors the persistence stand-in. It is an anchor for a distance,
	// not a published colour and not a claim about the background.
	const residualPigments = pigments.filter((pigment) => pigment.group === "residual")
	const anchor = residualPigments.sort((first, second) => second.areaFraction - first.areaFraction || first.id - second.id)[0]
	const rebuilt: Pigment[] = pigments.map((pigment) => ({
		...pigment,
		hasInterior: interior[pigment.id] === 1,
		textAreaFraction: textSum[pigment.id] / pixelCount,
		largestMaskAreaFraction: maskMax[pigment.id],
		persistenceBars:
			anchor === undefined
				? 0
				: okLabDistance(pigment.reprLab, anchor.reprLab) / sameColorBar(colorFromRgb(pigment.repr), colorFromRgb(anchor.repr)),
	}))

	const areaByGroup: Record<string, number> = {}
	for (const pigment of rebuilt) areaByGroup[pigment.group] = (areaByGroup[pigment.group] ?? 0) + pigment.areaFraction
	const labelsOut: Record<string, string[]> = {}
	for (const [group, set] of labelsByGroup) labelsOut[group] = [...set].sort()

	const textMasksFired = used.filter((region) => groupOf(region.concept, region.label) === "text").length

	return {
		residualMask: residual.mask,
		residualFraction: residual.count / pixelCount,
		groupOfPixel,
		pigments: rebuilt,
		pigmentOfPixel,
		diagnostics: { regionsUsed: used.length, regionsDropped: dropped, residualRelaxation: relaxation, textMasksFired, areaByGroup, labelsByGroup: labelsOut },
	}
}

export function packedOf(rgb: Rgb8): number {
	return packOf(rgb)
}
