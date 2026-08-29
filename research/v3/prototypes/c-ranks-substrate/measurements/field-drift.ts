/**
 * **The day-2 substrate kill** — `STATE.md` §Pre-registration. P3's Measurement A instrument,
 * re-run for the extent field, joined against P3's own binary rows.
 *
 * Statistics are P3's, unchanged (`field-drift.ts` in P3's `measurements/substrate/`, commit
 * 7c4b5d96): a field set's `e1Q95` / `e1Q50` = the (1 − τ) and 0.5 quantiles of OKLab distance from
 * the set's cascade median; drift = median |log ratio| across each comparison. Field sets here:
 *
 * - `extent`: top 25 % of E over eligible pixels (ladder only, no fit) — the claim under test;
 * - `gamma`: top 25 % of Γ = E·w·g (the pipeline's band when the fit explains ≥ 0.5) — recorded.
 *
 * P3's binary column is read from its shard files, keyed by repo-relative path with the worktree
 * prefix normalised, so the comparison is on identical bytes.
 *
 *   node --experimental-strip-types field-drift.ts compute --shard i/n --out summaries-si.jsonl
 *   node --experimental-strip-types field-drift.ts report --summaries "summaries-s*.jsonl" --out field-drift.json
 */

import { appendFile, readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { parseArgs } from "node:util"
import { globSync } from "node:fs"

import { GROUND_QUANTILE, TRIM_LEVEL } from "../src/constants.ts"
import { decodeImage, type DecodedImage } from "../src/decode.ts"
import { computeLadderFields } from "../src/ladder.ts"
import { fitField } from "../src/fit.ts"
import { cascadePixel, labDistance, quantileIndex, sortByKey, topWindow } from "../src/primitives.ts"

const HERE = import.meta.dirname
const REPO_ROOT = path.resolve(HERE, "..", "..", "..", "..", "..")
const P3_SUBSTRATE = "/Users/Flo/GitHub/palette/.worktrees/p3-fields/research/v3/prototypes/p3-fields/measurements/substrate"
const PLAN = path.join(P3_SUBSTRATE, "field-drift-plan.json")
const P3_PREFIX = "/Users/Flo/GitHub/palette/.worktrees/p3-fields/"
const MY_PREFIX = "/Users/Flo/GitHub/palette/.worktrees/c-ranks-substrate/"

type Task = { group: "pair" | "perturb"; key: string; arm: string | null; side: string; file: string }
type Plan = { files: string[]; tasks: Task[] }

type SetSummary = { fFraction: number; e1Q95: number; e1Q50: number; size: number }
type Summary = {
	file: string
	longEdge: number
	eligible: number
	extent: SetSummary
	gamma: SetSummary
	explained: number
	millis: number
}

function orderingQuantiles(image: DecodedImage, indices: Int32Array): { q95: number; q50: number } {
	const n = indices.length
	if (n === 0) return { q95: 0, q50: 0 }
	const median = cascadePixel(indices, n, image.lab, image.rgb)
	const key = (index: number): number => labDistance(image.lab, index, median)
	const byDistance = sortByKey(indices, key)
	return { q95: key(byDistance[quantileIndex(n, 1 - TRIM_LEVEL)]), q50: key(byDistance[quantileIndex(n, 0.5)]) }
}

function relative(file: string): string {
	return path.relative(REPO_ROOT, file.replace(P3_PREFIX, MY_PREFIX))
}

async function summarize(file: string): Promise<Summary> {
	const started = Date.now()
	const image = await decodeImage(file)
	const eligible = Math.max(1, image.eligibleIndices.length)
	const ladder = computeLadderFields(image)
	const byExtent = sortByKey(image.eligibleIndices, (i) => ladder.extent[i])
	const extentSet = topWindow(byExtent, GROUND_QUANTILE, 0)
	const extentQ = orderingQuantiles(image, extentSet)

	const initial = new Float64Array(image.width * image.height)
	for (let i = 0; i < image.eligibleIndices.length; i += 1) {
		const index = image.eligibleIndices[i]
		initial[index] = ladder.extent[index] * ladder.weight[index]
	}
	const fit = fitField(image, initial)
	const gamma = new Float64Array(image.width * image.height)
	for (let i = 0; i < image.eligibleIndices.length; i += 1) {
		const index = image.eligibleIndices[i]
		gamma[index] = ladder.extent[index] * ladder.weight[index] * fit.explainedWeight[index]
	}
	const byGamma = sortByKey(image.eligibleIndices, (i) => gamma[i])
	const gammaSet = topWindow(byGamma, GROUND_QUANTILE, 0)
	const gammaQ = orderingQuantiles(image, gammaSet)

	return {
		file: relative(file),
		longEdge: image.longEdge,
		eligible: image.eligibleIndices.length,
		extent: { fFraction: extentSet.length / eligible, e1Q95: extentQ.q95, e1Q50: extentQ.q50, size: extentSet.length },
		gamma: { fFraction: gammaSet.length / eligible, e1Q95: gammaQ.q95, e1Q50: gammaQ.q50, size: gammaSet.length },
		explained: fit.explained,
		millis: Date.now() - started,
	}
}

async function compute(shard: string, outPath: string, only: string[] | null): Promise<void> {
	const plan = JSON.parse(await readFile(PLAN, "utf8")) as Plan
	const [indexRaw, ofRaw] = shard.split("/")
	const index = Number(indexRaw)
	const of = Number(ofRaw)
	await rm(outPath, { force: true })
	let done = 0
	for (let i = index; i < plan.files.length; i += of) {
		const file = plan.files[i].replace(P3_PREFIX, MY_PREFIX)
		if (only !== null && !only.some((needle) => file.includes(needle))) continue
		try {
			const summary = await summarize(file)
			await appendFile(outPath, `${JSON.stringify(summary)}\n`)
		} catch (error) {
			await appendFile(outPath, `${JSON.stringify({ file: relative(file), error: String(error) })}\n`)
		}
		done += 1
		if (done % 20 === 0) console.log(`shard ${index}/${of}: ${done}`)
	}
	console.log(`shard ${index}/${of}: done ${done}`)
}

function median(values: number[]): number {
	if (values.length === 0) return Number.NaN
	const sorted = [...values].sort((a, b) => a - b)
	const middle = sorted.length >> 1
	return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}
function quantile(values: number[], q: number): number {
	if (values.length === 0) return Number.NaN
	const sorted = [...values].sort((a, b) => a - b)
	return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))]
}

type P3Row = { file: string; longEdge: number; binary: { fFraction: number; e1Q95: number; e1Q50: number } }

async function report(summaryGlob: string, outPath: string): Promise<void> {
	const plan = JSON.parse(await readFile(PLAN, "utf8")) as Plan
	const mine = new Map<string, Summary>()
	let errors = 0
	for (const file of globSync(summaryGlob)) {
		for (const line of (await readFile(file, "utf8")).split("\n")) {
			if (!line.trim()) continue
			const row = JSON.parse(line) as Summary & { error?: string }
			if (row.error !== undefined) {
				errors += 1
				console.log(`ERROR ${row.file}: ${row.error}`)
				continue
			}
			mine.set(row.file, row)
		}
	}
	const p3 = new Map<string, P3Row>()
	for (const file of globSync(path.join(P3_SUBSTRATE, "field-drift-summaries-s*.jsonl"))) {
		for (const line of (await readFile(file, "utf8")).split("\n")) {
			if (!line.trim()) continue
			const row = JSON.parse(line) as P3Row & { error?: string }
			if (row.error !== undefined || row.binary === undefined) continue
			p3.set(row.file, row)
		}
	}

	type Comparison = { group: string; arm: string | null; left: string; right: string; sameResolution: boolean }
	const grouped = new Map<string, Task[]>()
	for (const task of plan.tasks) {
		const id = `${task.group}|${task.key}`
		grouped.set(id, [...(grouped.get(id) ?? []), task])
	}
	const comparisons: Comparison[] = []
	let incomplete = 0
	for (const [, list] of grouped) {
		if (list.length !== 2) {
			incomplete += 1
			continue
		}
		const left = relative(list[0].file)
		const right = relative(list[1].file)
		const l = mine.get(left)
		const r = mine.get(right)
		if (l === undefined || r === undefined || !p3.has(left) || !p3.has(right)) {
			incomplete += 1
			continue
		}
		comparisons.push({ group: list[0].group, arm: list[0].arm, left, right, sameResolution: l.longEdge === r.longEdge })
	}
	const pairs = comparisons.filter((c) => c.group === "pair")
	const perturbations = comparisons.filter((c) => c.group === "perturb")
	console.log(`mine ${mine.size} files (${errors} errors) · p3 ${p3.size} files · ${pairs.length} pairs · ${perturbations.length} perturbations · ${incomplete} incomplete`)

	type Stat = (file: string) => number
	const stats: [string, Stat][] = [
		["binary.e1Q95", (f) => p3.get(f)!.binary.e1Q95],
		["binary.e1Q50", (f) => p3.get(f)!.binary.e1Q50],
		["binary.fFraction", (f) => p3.get(f)!.binary.fFraction],
		["extent.e1Q95", (f) => mine.get(f)!.extent.e1Q95],
		["extent.e1Q50", (f) => mine.get(f)!.extent.e1Q50],
		["extent.fFraction", (f) => mine.get(f)!.extent.fFraction],
		["gamma.e1Q95", (f) => mine.get(f)!.gamma.e1Q95],
		["gamma.e1Q50", (f) => mine.get(f)!.gamma.e1Q50],
	]
	const logRatios = (set: Comparison[], stat: Stat): number[] => {
		const out: number[] = []
		for (const c of set) {
			const a = stat(c.left)
			const b = stat(c.right)
			if (!(a > 0) || !(b > 0)) continue
			out.push(Math.abs(Math.log(a / b)))
		}
		return out
	}
	const table: Record<string, unknown> = {}
	console.log("statistic               pairs n | med|logR| |   p90 |  perturb n | med|logR| |   p90")
	for (const [name, stat] of stats) {
		const pl = logRatios(pairs, stat)
		const ql = logRatios(perturbations, stat)
		table[name] = { pairs: { n: pl.length, median: median(pl), p90: quantile(pl, 0.9) }, perturbations: { n: ql.length, median: median(ql), p90: quantile(ql, 0.9) } }
		console.log(`${name.padEnd(22)} ${String(pl.length).padStart(7)} | ${median(pl).toFixed(4).padStart(9)} | ${quantile(pl, 0.9).toFixed(4)} | ${String(ql.length).padStart(9)} | ${median(ql).toFixed(4).padStart(9)} | ${quantile(ql, 0.9).toFixed(4)}`)
	}
	const perArm: Record<string, unknown> = {}
	for (const arm of ["dither-lsb1", "jpeg-q92"]) {
		const set = perturbations.filter((c) => c.arm === arm)
		const cells: Record<string, number> = {}
		for (const [name, stat] of stats) cells[name] = median(logRatios(set, stat))
		perArm[arm] = { n: set.length, ...cells }
		console.log(`${arm} (n=${set.length}): ` + Object.entries(cells).map(([k, v]) => `${k}=${v.toFixed(4)}`).join("  "))
	}
	// Paired common subset: both substrates non-degenerate on both sides.
	const common: Record<string, unknown> = {}
	for (const [label, set] of [["pairs", pairs], ["perturbations", perturbations]] as const) {
		const ok = set.filter((c) => p3.get(c.left)!.binary.e1Q95 > 0 && p3.get(c.right)!.binary.e1Q95 > 0 && mine.get(c.left)!.extent.e1Q95 > 0 && mine.get(c.right)!.extent.e1Q95 > 0)
		const b = ok.map((c) => Math.abs(Math.log(p3.get(c.left)!.binary.e1Q95 / p3.get(c.right)!.binary.e1Q95)))
		const e = ok.map((c) => Math.abs(Math.log(mine.get(c.left)!.extent.e1Q95 / mine.get(c.right)!.extent.e1Q95)))
		const smaller = ok.filter((_, i) => e[i] < b[i]).length
		common[label] = { n: ok.length, binaryMedian: median(b), extentMedian: median(e), extentRowsSmaller: smaller }
		console.log(`paired ${label.padEnd(13)} n=${ok.length}  binary e1Q95 ${median(b).toFixed(4)}  extent e1Q95 ${median(e).toFixed(4)}  (extent smaller on ${smaller}/${ok.length})`)
	}
	const split: Record<string, unknown> = {}
	for (const [label, pred] of [["resolution differs", (c: Comparison) => !c.sameResolution], ["same resolution", (c: Comparison) => c.sameResolution]] as const) {
		const set = pairs.filter(pred)
		split[label] = { n: set.length, binaryMedian: median(logRatios(set, stats[0][1])), extentMedian: median(logRatios(set, stats[3][1])) }
		console.log(`${label.padEnd(20)} n=${set.length}  binary ${median(logRatios(set, stats[0][1])).toFixed(4)}  extent ${median(logRatios(set, stats[3][1])).toFixed(4)}`)
	}
	// The pre-registered clauses (STATE.md).
	const bp = (table["binary.e1Q95"] as { pairs: { median: number } }).pairs.median
	const bq = (table["binary.e1Q95"] as { perturbations: { median: number } }).perturbations.median
	const ep = (table["extent.e1Q95"] as { pairs: { median: number } }).pairs.median
	const eq = (table["extent.e1Q95"] as { perturbations: { median: number } }).perturbations.median
	const b50p = (table["binary.e1Q50"] as { pairs: { median: number } }).pairs.median
	const b50q = (table["binary.e1Q50"] as { perturbations: { median: number } }).perturbations.median
	const e50p = (table["extent.e1Q50"] as { pairs: { median: number } }).pairs.median
	const e50q = (table["extent.e1Q50"] as { perturbations: { median: number } }).perturbations.median
	const verdict = {
		clause1_pairs: { extent: ep, bar: bp / 2, pass: ep <= bp / 2 },
		clause2_perturbations: { extent: eq, bar: bq / 2, pass: eq <= bq / 2 },
		e1Q50_notContradicting: { pairs: e50p <= b50p, perturbations: e50q <= b50q },
		PASS: ep <= bp / 2 && eq <= bq / 2 && e50p <= b50p && e50q <= b50q,
	}
	console.log("\nPRE-REGISTERED KILL:", JSON.stringify(verdict))
	await writeFile(outPath, `${JSON.stringify({ what: "Arm C day-2 substrate kill — STATE.md pre-registration", writtenAt: new Date().toISOString(), counts: { mine: mine.size, p3: p3.size, errors, pairs: pairs.length, perturbations: perturbations.length, incomplete }, table, perArm, common, split, verdict }, null, 2)}\n`)
	console.log(`wrote ${outPath}`)
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: "string" }, shard: { type: "string" }, summaries: { type: "string" }, only: { type: "string" } } })
if (positionals[0] === "compute") await compute(values.shard ?? "0/1", path.resolve(values.out!), values.only === undefined ? null : values.only.split(","))
else if (positionals[0] === "report") await report(values.summaries!, path.resolve(values.out ?? path.join(HERE, "field-drift.json")))
else {
	console.error("usage: field-drift.ts compute --shard i/n --out … | report --summaries glob --out …")
	process.exit(2)
}
