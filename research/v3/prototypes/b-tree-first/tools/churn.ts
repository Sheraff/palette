/**
 * **Pre-registered falsifier 1 (proposal §8): pigment-set churn under ±1-LSB dither.**
 *
 * Bar, written before the run (`STATE.md`): over the robustness harness's perturbation set (100
 * covers, `data/robustness/perturbation-set-1.json`), the pigment set changes membership on more
 * than 10% of covers ⇒ the persistence-at-the-bar claim (§2.3, §4.1) is false — *wrong*, not
 * under-built, because the cut is the contract's ruler, not a parameter.
 *
 * "Changes membership": the two pigment sets (baseline, dithered) are matched greedily by nearest
 * OKLab distance under the pair's regional bar; a cover *churns* when any pigment with area ≥ the
 * field size is unmatched, OR when the matched fraction of pigment area is below 0.95. Both
 * readings are reported; the pre-registered one is the first (large pigments), the second is
 * diagnostic. The canvas node change (whether majority descent stopped at a shape with the same
 * bbox) is reported beside it.
 *
 *     node --experimental-strip-types tools/churn.ts [--limit N] --out <file.json>
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { okLabDistance } from "../../../src/contract/color.ts"
import { armByName, materializeArm } from "../../../src/robustness/perturb.ts"
import { paletteWithDiagnostics } from "../src/candidate.ts"
import { FIELD_AREA_FRACTION } from "../src/constants.ts"
import { barBetweenLabs } from "../src/fast-bar.ts"
import type { Pigment } from "../src/pigments.ts"

const HERE = dirname(fileURLToPath(import.meta.url))
const V3 = resolve(HERE, "../../..")
const REPO = resolve(V3, "../..")
const args = process.argv.slice(2)
const limit = args.includes("--limit") ? Number(args[args.indexOf("--limit") + 1]) : Number.POSITIVE_INFINITY
const outPath = args[args.indexOf("--out") + 1]
const set = JSON.parse(readFileSync(resolve(V3, "data/robustness/perturbation-set-1.json"), "utf8")) as { covers: { artworkId: string; path: string; sha256: string }[] }
const cacheDir = resolve(V3, "data/robustness/cache")
const arm = armByName("dither-lsb1")

type Row = { artworkId: string; pigments: [number, number]; unmatchedLarge: number; matchedAreaFraction: number; canvasSame: boolean; churn: boolean }
// Rows are appended to a sidecar JSONL as they land and resumed from it, so a killed run loses
// nothing and re-running never recomputes a cover.
const sidecar = resolve(outPath).replace(/\.json$/, ".rows.jsonl")
mkdirSync(dirname(sidecar), { recursive: true })
const rows: Row[] = existsSync(sidecar) ? readFileSync(sidecar, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as Row) : []
const done = new Set(rows.map((row) => row.artworkId))
const covers = [...set.covers].sort((a, b) => a.artworkId.localeCompare(b.artworkId)).slice(0, limit)
for (const cover of covers) {
	if (done.has(cover.artworkId)) continue
	const files = await materializeArm(resolve(REPO, cover.path), cover.sha256, arm, cacheDir)
	const a = await paletteWithDiagnostics(files.baselinePath)
	const b = await paletteWithDiagnostics(files.perturbedPath)
	const match = (from: readonly Pigment[], to: readonly Pigment[]): { unmatchedLarge: number; matchedArea: number } => {
		const used = new Set<number>()
		let unmatchedLarge = 0
		let matchedArea = 0
		for (const pigment of [...from].sort((x, y) => y.areaFraction - x.areaFraction)) {
			let best = -1
			let bestDistance = Number.POSITIVE_INFINITY
			for (const candidate of to) {
				if (used.has(candidate.id)) continue
				const distance = okLabDistance(pigment.reprLab, candidate.reprLab)
				if (distance < barBetweenLabs(pigment.reprLab, candidate.reprLab) && distance < bestDistance) {
					bestDistance = distance
					best = candidate.id
				}
			}
			if (best === -1) {
				if (pigment.areaFraction >= FIELD_AREA_FRACTION) unmatchedLarge += 1
			} else {
				used.add(best)
				matchedArea += pigment.areaFraction
			}
		}
		return { unmatchedLarge, matchedArea }
	}
	const forward = match(a.pigments, b.pigments)
	const backward = match(b.pigments, a.pigments)
	const unmatchedLarge = forward.unmatchedLarge + backward.unmatchedLarge
	const matchedAreaFraction = Math.min(forward.matchedArea, backward.matchedArea)
	const la = a.lanes[0].tree
	const lb = b.lanes[0].tree
	const canvasSame =
		la.nodeMinX[a.canvas.node] === lb.nodeMinX[b.canvas.node] &&
		la.nodeMinY[a.canvas.node] === lb.nodeMinY[b.canvas.node] &&
		la.nodeMaxX[a.canvas.node] === lb.nodeMaxX[b.canvas.node] &&
		la.nodeMaxY[a.canvas.node] === lb.nodeMaxY[b.canvas.node]
	rows.push({ artworkId: cover.artworkId, pigments: [a.pigments.length, b.pigments.length], unmatchedLarge, matchedAreaFraction, canvasSame, churn: unmatchedLarge > 0 })
	appendFileSync(sidecar, JSON.stringify(rows[rows.length - 1]) + "\n")
	process.stderr.write(rows[rows.length - 1].churn ? "X" : ".")
}
const churned = rows.filter((row) => row.churn).length
const areaBelow = rows.filter((row) => row.matchedAreaFraction < 0.95).length
const canvasMoved = rows.filter((row) => !row.canvasSame).length
const summary = { covers: rows.length, churned, churnRate: churned / rows.length, preregisteredBar: 0.1, fired: churned / rows.length > 0.1, matchedAreaBelow95: areaBelow, canvasMoved, rows }
mkdirSync(dirname(resolve(outPath)), { recursive: true })
writeFileSync(resolve(outPath), JSON.stringify(summary, null, 1))
console.log(`\n${JSON.stringify({ ...summary, rows: undefined })}`)
