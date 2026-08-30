/**
 * **The oracle's object evidence.** Reads the dev-time SAM run
 * (`research/v3/data/sam/sam-eval-142-v5-allnouns.jsonl`, schema `sam-regions-dynamic.v1`) and
 * decodes each region's COCO compressed RLE into a native-resolution binary mask.
 *
 * Nothing here ships. This arm exists to answer one question — *with perfect object information,
 * do role assignments become right?* — so it reads labels a runtime pipeline could not have.
 *
 * **Measured, 2026-08-30 (`tools/survey.ts`):** every one of the 142 covers in the run carries
 * `mask_width x mask_height` exactly equal to its header dimensions, so masks index native pixels
 * directly and no rescaling is performed anywhere in this arm.
 */

import fs from "node:fs"

export type MaskRegion = Readonly<{
	imageId: string
	imagePath: string
	/** The concept as the SAM run wrote it (`letter`, `person`, `emblem`, `dyn-noun-3`, …). */
	concept: string
	/** For `dyn-*` concepts, the VLM noun the tag stands for; otherwise the concept itself. */
	label: string
	instanceIdx: number
	areaFraction: number
	score: number
	width: number
	height: number
	bbox: Readonly<{ x: number; y: number; w: number; h: number }>
	rle: string
}>

export type CalibratedCut = Readonly<{
	scoreThreshold: number
	groupThresholds: Readonly<Record<string, number>>
	maxAreaFraction: number
	dynamicUsesPooled: boolean
}>

export type MaskedCover = Readonly<{
	imageId: string
	imagePath: string
	width: number
	height: number
	collection: string
	concepts: readonly string[]
	cut: CalibratedCut
	regions: readonly MaskRegion[]
}>

/**
 * The SAM run's **own** calibrated cut, per image, applied verbatim rather than re-chosen here.
 * Groups are `oracle/sam/config.py`'s: `text_like` = words/letter/lettering/display-text,
 * `cjk_script` = cjk-script/kanji; dynamic concepts use the pooled threshold when the run says so.
 * `max_area_fraction` drops a region that covers more than half the cover.
 */
const TEXT_LIKE: ReadonlySet<string> = new Set(["words", "letter", "lettering", "display-text"])
const CJK_SCRIPT: ReadonlySet<string> = new Set(["cjk-script", "kanji"])

export function passesCut(region: MaskRegion, cut: CalibratedCut): boolean {
	if (region.areaFraction > cut.maxAreaFraction) return false
	if (TEXT_LIKE.has(region.concept)) return region.score >= (cut.groupThresholds.text_like ?? cut.scoreThreshold)
	if (CJK_SCRIPT.has(region.concept)) return region.score >= (cut.groupThresholds.cjk_script ?? cut.scoreThreshold)
	return region.score >= cut.scoreThreshold
}

/**
 * COCO **compressed** RLE counts: LEB128-style base-32 over ASCII, each count after the second
 * delta-coded against the count two positions back. Reference: `pycocotools/_mask.pyx`
 * `rleFrString`.
 */
function decodeCounts(source: string): number[] {
	const counts: number[] = []
	let p = 0
	while (p < source.length) {
		let x = 0
		let k = 0
		let more = 1
		while (more) {
			const c = source.charCodeAt(p) - 48
			x |= (c & 0x1f) << (5 * k)
			more = c & 0x20
			p += 1
			k += 1
			if (!more && c & 0x10) x |= -1 << (5 * k)
		}
		if (counts.length > 2) x += counts[counts.length - 2]
		counts.push(x)
	}
	return counts
}

/**
 * Decode one region to a raster-order binary mask. COCO runs are **column-major** (index = x·h + y)
 * and start with a run of zeros.
 */
export function decodeMask(region: MaskRegion): Uint8Array {
	const { width, height } = region
	const mask = new Uint8Array(width * height)
	const counts = decodeCounts(region.rle)
	let index = 0
	let value = 0
	for (const count of counts) {
		if (value === 1) {
			for (let step = 0; step < count; step += 1) {
				const linear = index + step
				const x = (linear / height) | 0
				const y = linear - x * height
				mask[y * width + x] = 1
			}
		}
		index += count
		value ^= 1
	}
	return mask
}

/** The dynamic-tag → VLM-noun map carried on the run's `image` record. */
function dynamicLabels(record: Record<string, unknown>): Map<string, string> {
	const map = new Map<string, string>()
	const derivation = record.dynamic_derivation
	if (!Array.isArray(derivation)) return map
	for (const block of derivation as Record<string, unknown>[]) {
		const entries = block.entries
		if (Array.isArray(entries)) {
			for (const entry of entries as Record<string, unknown>[]) {
				const tag = entry.tag
				if (typeof tag !== "string") continue
				const label = (entry.normalized ?? entry.prompt ?? entry.raw) as string | null
				if (typeof label === "string") map.set(tag, label)
			}
		}
		const tag = block.tag
		if (typeof tag === "string") {
			const label = (block.prompt ?? block.value) as string | null
			if (typeof label === "string") map.set(tag, label)
		}
	}
	return map
}

export function loadMaskRun(jsonlPath: string): Map<string, MaskedCover> {
	const covers = new Map<string, { record: Record<string, unknown>; labels: Map<string, string>; regions: MaskRegion[] }>()
	const text = fs.readFileSync(jsonlPath, "utf8")
	for (const line of text.split("\n")) {
		if (line.trim().length === 0) continue
		const row = JSON.parse(line) as Record<string, unknown>
		if (row.record_type === "image") {
			const imageId = row.image_id as string
			covers.set(imageId, { record: row, labels: dynamicLabels(row), regions: [] })
		}
	}
	for (const line of text.split("\n")) {
		if (line.trim().length === 0) continue
		const row = JSON.parse(line) as Record<string, unknown>
		if (row.record_type !== "region" || typeof row.mask_rle !== "string") continue
		const imageId = row.image_id as string
		const cover = covers.get(imageId)
		if (cover === undefined) continue
		const concept = row.concept as string
		cover.regions.push({
			imageId,
			imagePath: row.image_path as string,
			concept,
			label: cover.labels.get(concept) ?? concept,
			instanceIdx: row.instance_idx as number,
			areaFraction: row.area_fraction as number,
			score: row.score as number,
			width: row.mask_width as number,
			height: row.mask_height as number,
			bbox: { x: row.bbox_x as number, y: row.bbox_y as number, w: row.bbox_w as number, h: row.bbox_h as number },
			rle: row.mask_rle as string,
		})
	}
	const out = new Map<string, MaskedCover>()
	for (const [imageId, cover] of covers) {
		const first = cover.regions[0]
		const raw = (cover.record.calibrated_cut ?? {}) as Record<string, unknown>
		out.set(imageId, {
			imageId,
			imagePath: cover.record.image_path as string,
			width: first?.width ?? 0,
			height: first?.height ?? 0,
			collection: cover.record.collection as string,
			cut: {
				scoreThreshold: (raw.score_threshold as number) ?? 0,
				groupThresholds: (raw.group_thresholds as Record<string, number>) ?? {},
				maxAreaFraction: (raw.max_area_fraction as number) ?? 1,
				dynamicUsesPooled: (raw.dynamic_concepts_use_pooled_threshold as boolean) ?? true,
			},
			concepts: [...new Set(cover.regions.map((region) => region.concept))].sort(),
			regions: cover.regions.slice().sort((a, b) => b.areaFraction - a.areaFraction || a.concept.localeCompare(b.concept) || a.instanceIdx - b.instanceIdx),
		})
	}
	return out
}
