/**
 * Decode released batch `pair-034` (`bc-mtfksy0c-ec7e5844`).
 *
 * Three sources, joined and cross-checked rather than trusted:
 *  1. the warehouse — every `verdict`, `note`, `veto`, `endorsed-sample` and `amendment` carrying
 *     this batch id; the latest record per item wins (autosave writes drafts);
 *  2. the review server's batch log `data/review-server/batches.jsonl` — the per-batch salt and the
 *     `blinding` map from served letter to pushed index. **Reading it is only legitimate because the
 *     batch is released**;
 *  3. this arm's own `review-rounds/pair-034/items.json` — the pushed sides, in pushed order.
 *
 * The verification: for every item and both letters, the warehouse's `side<letter>` palette and
 * `variantId` must equal `items.json`'s `sides[blinding[letter]]`. Measured: the warehouse writes
 * verdicts in **served** order, so `gradeA` is the grade of whatever the reviewer saw as A, and
 * `sideA.variantId` is what that was. Any mismatch fails the run loudly.
 *
 * Writes `review-rounds/pair-034/verdicts.json`; `VERDICTS.md` is written beside it by hand from
 * this output, because the per-cover reading of a note is a judgement and not a transform.
 */
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import { resolve } from "node:path"
import { V3_ROOT } from "../src/paths.ts"

const BATCH = "pair-034"
const HERE = resolve(V3_ROOT, "prototypes/oracle-upper-bound")

/** The live warehouse and batch log are in the main checkout, not this worktree's data/. */
const commonDir = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: V3_ROOT, encoding: "utf8" }).trim()
const MAIN_V3 = resolve(commonDir, "..", "research/v3")
const readJsonl = (path: string): Record<string, unknown>[] =>
	fs.readFileSync(path, "utf8").split("\n").filter((line) => line.trim().length > 0).map((line) => JSON.parse(line) as Record<string, unknown>)

const warehouse = readJsonl(resolve(MAIN_V3, "data/warehouse/warehouse.jsonl"))
const inBatch = warehouse.filter((row) => {
	const batch = row.batch as { id?: string } | undefined
	return batch?.id === BATCH || row.batchId === BATCH
})
const byType = (type: string) => inBatch.filter((row) => row.type === type)
const verdicts = byType("verdict")
const amendments = byType("amendment")
const notes = byType("note")
const vetoes = byType("veto")
const endorsed = byType("endorsed-sample")

const batchLog = readJsonl(resolve(MAIN_V3, "data/review-server/batches.jsonl")).find((row) => (row.batch as { batchId?: string } | undefined)?.batchId === BATCH)
if (batchLog === undefined) throw new Error(`no batch-log record for ${BATCH}`)
const logItems = batchLog.items as { itemId: string; blinding: { A: number; B: number }; paletteHashes: string[]; colorNames: Record<string, string> }[]
const pushed = JSON.parse(fs.readFileSync(resolve(HERE, "review-rounds", BATCH, "items.json"), "utf8")) as { items: { itemId: string; sides: { variantId: string; palette: Record<string, unknown> }[] }[] }
const pushedById = new Map(pushed.items.map((item) => [item.itemId, item]))

// Latest verdict per item; an amendment on that verdict supersedes it.
const latest = new Map<string, Record<string, unknown>>()
const draftCounts = new Map<string, number>()
for (const verdict of verdicts) {
	const itemId = verdict.itemId as string
	draftCounts.set(itemId, (draftCounts.get(itemId) ?? 0) + 1)
	const held = latest.get(itemId)
	if (held === undefined || (verdict.ts as string) > (held.ts as string)) latest.set(itemId, verdict)
}
for (const amendment of amendments) {
	const target = amendment.amends as string | undefined
	for (const [itemId, verdict] of latest) if (verdict.id === target) latest.set(itemId, { ...verdict, ...(amendment.fields as Record<string, unknown>), amendedBy: amendment.id })
}

let mismatches = 0
const rows = logItems.map((logItem) => {
	const verdict = latest.get(logItem.itemId)
	if (verdict === undefined) throw new Error(`no verdict for ${logItem.itemId}`)
	const item = pushedById.get(logItem.itemId)
	if (item === undefined) throw new Error(`${logItem.itemId} is not in items.json`)
	for (const letter of ["A", "B"] as const) {
		const served = verdict[`side${letter}`] as { variantId: string; palette: Record<string, unknown> }
		const expected = item.sides[logItem.blinding[letter]]
		if (served.variantId !== expected.variantId || JSON.stringify(served.palette) !== JSON.stringify(expected.palette)) {
			mismatches += 1
			console.error(`DECODE MISMATCH ${logItem.itemId} side${letter}`)
		}
	}
	const oracleLetter = (verdict.sideA as { variantId: string }).variantId.startsWith("oracle") ? "A" : "B"
	const armBLetter = oracleLetter === "A" ? "B" : "A"
	const preference = verdict.preference as string | null
	const preferred = preference === null || preference === "no-preference" ? "no-preference" : preference === oracleLetter.toLowerCase() ? "oracle" : "arm-b"
	return {
		itemId: logItem.itemId,
		oracleWasServedAs: oracleLetter,
		oracleGrade: verdict[`grade${oracleLetter}`] as string,
		armBGrade: verdict[`grade${armBLetter}`] as string,
		preferenceRaw: preference,
		preferredSide: preferred,
		preferenceSource: verdict.preferenceSource as string,
		confound: verdict.confound as boolean,
		confoundNote: verdict.confoundNote as string | null,
		comment: verdict.comment as string,
		verdictId: verdict.id as string,
		draftsWritten: draftCounts.get(logItem.itemId) ?? 0,
		oraclePalette: (verdict[`side${oracleLetter}`] as { palette: Record<string, unknown> }).palette,
		armBPalette: (verdict[`side${armBLetter}`] as { palette: Record<string, unknown> }).palette,
		servedColorNames: logItem.colorNames,
	}
})
if (mismatches > 0) throw new Error(`${mismatches} decode mismatches — the join is wrong, nothing written`)

const out = {
	batch: BATCH,
	batchComplete: (warehouse.find((row) => row.type === "batch-complete" && row.batchId === BATCH) as Record<string, unknown> | undefined)?.id ?? null,
	batchCompleteNote: (warehouse.find((row) => row.type === "batch-complete" && row.batchId === BATCH) as Record<string, unknown> | undefined)?.note ?? null,
	recordCensus: { verdict: verdicts.length, distinctItems: latest.size, amendment: amendments.length, note: notes.length, veto: vetoes.length, endorsedSample: endorsed.length },
	decodeVerified: true,
	blindingSalt: batchLog.blindingSalt as string,
	items: rows,
}
fs.writeFileSync(resolve(HERE, "review-rounds", BATCH, "verdicts.json"), `${JSON.stringify(out, null, "\t")}\n`)
console.log(JSON.stringify({ census: out.recordCensus, decodeVerified: true }, null, 1))
for (const row of rows) console.log(`${row.itemId.slice(-10)} oracle=side${row.oracleWasServedAs} o=${row.oracleGrade} b=${row.armBGrade} pref=${row.preferredSide} (${row.preferenceSource}) drafts=${row.draftsWritten} note=${row.comment.trim().length > 0}`)
