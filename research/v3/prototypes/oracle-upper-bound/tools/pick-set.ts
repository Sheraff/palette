/**
 * Pick the experiment set: ~30 masked covers, class-mixed, deterministic.
 *
 * The brief asks first for every round-1/round-2 cover that has masks, then the Phase 2 covers with
 * a face-as-field / logo / frame complaint that have masks, then stratified others. **Measured
 * 2026-08-30: the first two lists are empty** — none of the 13 round covers and only 1 of the 35
 * commented Phase 2 covers is in the SAM run (`measurements/mask-survey.json`, `needsMasks`). The
 * one that is (`…269ead63cf2376a6b67d`) is force-included; the rest of the set is stratified.
 *
 * Selection inside a class is deterministic and spread rather than "first n": covers are sorted by
 * imageId and sampled at an even stride, so the set is not all one shard.
 */
import fs from "node:fs"
import { resolve } from "node:path"
import { V3_ROOT } from "../src/paths.ts"

const MEASUREMENTS = resolve(V3_ROOT, "prototypes/oracle-upper-bound/measurements")
const survey = JSON.parse(fs.readFileSync(resolve(MEASUREMENTS, "mask-survey.json"), "utf8")) as {
	rows: { imageId: string; stem: string; imagePath: string; klass: string; size: string; regionsKept: number; areaByGroup: Record<string, number> }[]
	commentedCovers: { masked: string[] }
}

/** Target size per class. `[UNCALIBRATED]` — a spread, chosen to reach ~30 with every class present. */
const QUOTA: Readonly<Record<string, number>> = { "photo-subject": 11, "flat-graphic": 8, mixed: 6, "text-dominant": 5, framed: 0 }

const forced = new Set(survey.commentedCovers.masked)
const picked: typeof survey.rows = []
for (const [klass, quota] of Object.entries(QUOTA)) {
	const pool = survey.rows.filter((row) => row.klass === klass && row.regionsKept > 0).sort((first, second) => first.imageId.localeCompare(second.imageId))
	const forcedHere = pool.filter((row) => forced.has(row.stem))
	const rest = pool.filter((row) => !forced.has(row.stem))
	const want = Math.max(0, Math.min(quota, pool.length) - forcedHere.length)
	const stride = rest.length > 0 && want > 0 ? rest.length / want : 0
	const chosen: typeof survey.rows = [...forcedHere]
	for (let index = 0; index < want; index += 1) chosen.push(rest[Math.min(rest.length - 1, Math.floor(index * stride))])
	picked.push(...chosen)
}
const unique = [...new Map(picked.map((row) => [row.imageId, row])).values()].sort((first, second) => first.klass.localeCompare(second.klass) || first.imageId.localeCompare(second.imageId))

fs.writeFileSync(resolve(MEASUREMENTS, "experiment-set.json"), `${JSON.stringify({ count: unique.length, byClass: unique.reduce<Record<string, number>>((acc, row) => ({ ...acc, [row.klass]: (acc[row.klass] ?? 0) + 1 }), {}), covers: unique }, null, "\t")}\n`)
fs.writeFileSync(resolve(MEASUREMENTS, "experiment-set.covers.txt"), `${unique.map((row) => row.imagePath).join("\n")}\n`)
console.log(JSON.stringify({ count: unique.length, byClass: unique.reduce<Record<string, number>>((acc, row) => ({ ...acc, [row.klass]: (acc[row.klass] ?? 0) + 1 }), {}), sizes: unique.reduce<Record<string, number>>((acc, row) => ({ ...acc, [row.size]: (acc[row.size] ?? 0) + 1 }), {}) }, null, 1))
