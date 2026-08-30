/**
 * Survey the dev-time SAM run: which covers carry masks, what the concept vocabulary actually is,
 * and which class each masked cover falls into. Writes `measurements/mask-survey.json` and prints a
 * summary. Read-only over the oracle's data.
 */
import fs from "node:fs"
import { resolve } from "node:path"
import { groupOf } from "../src/concepts.ts"
import { loadMaskRun, passesCut, type MaskedCover } from "../src/masks.ts"
import { MASK_RUN_PATH } from "../src/oracle-constants.ts"
import { V3_ROOT } from "../src/paths.ts"

export type CoverClass = "framed" | "photo-subject" | "text-dominant" | "flat-graphic" | "mixed"

/** `[UNCALIBRATED]` — stratification only; no palette depends on these. */
const PERSON_AREA = 0.05
const TEXT_DOMINANT_AREA = 0.15
const FLAT_GRAPHIC_MASKED_AREA = 0.1

export function classify(cover: MaskedCover): { klass: CoverClass; areaByGroup: Record<string, number>; personArea: number } {
	const areaByGroup: Record<string, number> = {}
	let personArea = 0
	for (const region of cover.regions) {
		if (!passesCut(region, cover.cut)) continue
		const group = groupOf(region.concept, region.label)
		areaByGroup[group] = (areaByGroup[group] ?? 0) + region.areaFraction
		if (region.concept === "person" || region.concept === "face") personArea += region.areaFraction
	}
	const masked = (areaByGroup.text ?? 0) + (areaByGroup.subject ?? 0) + (areaByGroup.badge ?? 0) + (areaByGroup.frame ?? 0)
	if ((areaByGroup.frame ?? 0) > 0) return { klass: "framed", areaByGroup, personArea }
	if (personArea >= PERSON_AREA) return { klass: "photo-subject", areaByGroup, personArea }
	if ((areaByGroup.text ?? 0) >= TEXT_DOMINANT_AREA) return { klass: "text-dominant", areaByGroup, personArea }
	if (masked < FLAT_GRAPHIC_MASKED_AREA) return { klass: "flat-graphic", areaByGroup, personArea }
	return { klass: "mixed", areaByGroup, personArea }
}

const run = loadMaskRun(resolve(V3_ROOT, MASK_RUN_PATH))
const concepts = new Map<string, number>()
const nouns = new Map<string, number>()
const rows: Record<string, unknown>[] = []
for (const cover of run.values()) {
	const kept = cover.regions.filter((region) => passesCut(region, cover.cut))
	for (const region of kept) {
		concepts.set(region.concept, (concepts.get(region.concept) ?? 0) + 1)
		nouns.set(region.label, (nouns.get(region.label) ?? 0) + 1)
	}
	const { klass, areaByGroup, personArea } = classify(cover)
	rows.push({
		imageId: cover.imageId,
		stem: cover.imageId.replace(/\.[a-z0-9]+$/i, ""),
		imagePath: cover.imagePath,
		collection: cover.collection,
		size: `${cover.width}x${cover.height}`,
		regionsTotal: cover.regions.length,
		regionsKept: kept.length,
		klass,
		areaByGroup,
		personArea,
		concepts: [...new Set(kept.map((region) => region.concept))].sort(),
		labels: [...new Set(kept.map((region) => region.label))].sort(),
	})
}

const byClass: Record<string, number> = {}
for (const row of rows) byClass[row.klass as string] = (byClass[row.klass as string] ?? 0) + 1

// Which covers the reviewer has already judged, and which of them are masked.
const warehouse = fs.readFileSync(resolve(V3_ROOT, "data/warehouse/warehouse.jsonl"), "utf8")
const commented = new Set<string>()
for (const line of warehouse.split("\n")) {
	if (line.trim().length === 0) continue
	const row = JSON.parse(line) as Record<string, unknown>
	if (row.type !== "verdict") continue
	if (typeof row.comment === "string" && row.comment.trim().length > 0 && typeof row.itemId === "string") commented.add(row.itemId)
}
const stems = new Set(rows.map((row) => row.stem as string))
const roundCovers: string[] = []
for (const round of ["round-1", "round-2"]) {
	const text = fs.readFileSync(resolve(V3_ROOT, `phase-3/rounds/${round}/covers.txt`), "utf8")
	for (const line of text.split("\n")) {
		if (line.trim().length === 0) continue
		roundCovers.push(line.trim())
	}
}
const roundStems = [...new Set(roundCovers.map((path) => (path.split("/").pop() ?? path).replace(/\.[a-z0-9]+$/i, "")))]

const report = {
	runPath: MASK_RUN_PATH,
	covers: rows.length,
	byClass,
	concepts: Object.fromEntries([...concepts.entries()].sort((a, b) => b[1] - a[1])),
	distinctNouns: nouns.size,
	nouns: Object.fromEntries([...nouns.entries()].sort((a, b) => b[1] - a[1])),
	roundCovers: { total: roundStems.length, masked: roundStems.filter((stem) => stems.has(stem)), needsMasks: roundStems.filter((stem) => !stems.has(stem)) },
	commentedCovers: { total: commented.size, masked: [...commented].filter((stem) => stems.has(stem)), needsMasks: [...commented].filter((stem) => !stems.has(stem)).sort() },
	rows,
}
fs.mkdirSync(resolve(V3_ROOT, "prototypes/oracle-upper-bound/measurements"), { recursive: true })
fs.writeFileSync(resolve(V3_ROOT, "prototypes/oracle-upper-bound/measurements/mask-survey.json"), `${JSON.stringify(report, null, "\t")}\n`)
console.log(JSON.stringify({ covers: report.covers, byClass, concepts: report.concepts, distinctNouns: report.distinctNouns, roundCovers: report.roundCovers, commented: { total: commented.size, masked: report.commentedCovers.masked, needsMasksCount: report.commentedCovers.needsMasks.length } }, null, 1))
