/**
 * Stage the PAIRWISE round: oracle-assisted vs Arm B, same cover, blinded by the server.
 *
 * **Stage only — nothing is pushed.** Writes `review-rounds/pair-03{1,2,3}/items.json` in the review
 * server's push schema (`src/review-server/README.md`, "Pushing a batch"): `itemId` is the artwork
 * stem, `sides` carries the TRUE variant ids, and the server hides them behind its own per-batch
 * salt. Ten items per batch, class-mixed by round-robin over the class-sorted set, so no batch is
 * one class.
 */
import fs from "node:fs"
import { execFileSync } from "node:child_process"
import { basename, resolve } from "node:path"
import { ALGORITHM_VERSION, PREPROCESSING_VERSION } from "../src/oracle-constants.ts"
import { V3_ROOT } from "../src/paths.ts"

const HERE = resolve(V3_ROOT, "prototypes/oracle-upper-bound")
const MEASUREMENTS = resolve(HERE, "measurements")
const ARM_B_WORKTREE = resolve(V3_ROOT, "../../../b-tree-first")

/** The Phase 2 verdicts that motivate this round, by record id. */
const FUNDED_BY = [
	"v-msp1who6-06e3dd29", // face taken as background; surface collapsed
	"v-msp1ib2f-de9a78d4", // "pink is the color of the face of a person … doesn't really fit as a background"
	"v-msp1tg8s-537e231c", // "…only present in the very small label logo at the bottom"
	"v-msonpddy-bb37fdb4", // "there aren't 2 shades of yellow on that artwork"
]

const readJsonl = (path: string): Record<string, unknown>[] =>
	fs.readFileSync(path, "utf8").split("\n").filter((line) => line.trim().length > 0).map((line) => JSON.parse(line) as Record<string, unknown>)

const oracleRows = new Map(readJsonl(resolve(MEASUREMENTS, "oracle-set.jsonl")).map((row) => [row.imageId as string, row]))
const armBRows = new Map(readJsonl(resolve(MEASUREMENTS, "arm-b-set.jsonl")).map((row) => [row.imageId as string, row]))
const set = JSON.parse(fs.readFileSync(resolve(MEASUREMENTS, "experiment-set.json"), "utf8")) as { covers: { imageId: string; stem: string; imagePath: string; klass: string; size: string }[] }

const oracleCommit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: resolve(V3_ROOT, "../.."), encoding: "utf8" }).trim()
const oracleDirty = execFileSync("git", ["status", "--porcelain"], { cwd: resolve(V3_ROOT, "../.."), encoding: "utf8" }).trim().length > 0
const armBCommit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ARM_B_WORKTREE, encoding: "utf8" }).trim()
const armBDirty = execFileSync("git", ["status", "--porcelain"], { cwd: ARM_B_WORKTREE, encoding: "utf8" }).trim().length > 0

/** Arm B's `run-one.ts` prints stops as `"#rrggbb@0.79"`; the push schema wants objects. */
function stopsOf(gradient: unknown): { color: string; position: number }[] | null {
	if (!Array.isArray(gradient)) return null
	return (gradient as string[]).map((entry) => {
		const [hex, position] = entry.split("@")
		return { color: hex, position: Number(position) }
	})
}

// A cover whose Arm B side failed cannot be a pairwise item. Measured 2026-08-30: Arm B's HEAD
// default runs out of heap on `images/artofficial.jpg` (1000x1000) — recorded in STATE.md as a
// finding about Arm B's cost, and the cover is dropped from the round rather than half-staged.
const dropped = set.covers.filter((cover) => (oracleRows.get(cover.imageId)?.error ?? armBRows.get(cover.imageId)?.error) !== undefined).map((cover) => cover.stem)
const usable = set.covers.filter((cover) => !dropped.includes(cover.stem))
const ordered = usable.slice().sort((first, second) => first.klass.localeCompare(second.klass) || first.imageId.localeCompare(second.imageId))
const batches: (typeof ordered)[] = [[], [], []]
ordered.forEach((cover, index) => batches[index % 3].push(cover))
if (dropped.length > 0) console.log(`dropped (a side failed): ${dropped.join(", ")}`)

const summary: Record<string, unknown>[] = []
batches.forEach((covers, index) => {
	const batchId = `pair-03${index + 1}`
	const items = covers.map((cover) => {
		const oracle = oracleRows.get(cover.imageId)
		const armB = armBRows.get(cover.imageId)
		if (oracle === undefined || armB === undefined) throw new Error(`missing a side for ${cover.imageId}`)
		if (oracle.error !== undefined || armB.error !== undefined) throw new Error(`a side failed for ${cover.imageId}`)
		const oracleRoles = oracle.roles as Record<string, string>
		const armBRoles = armB.roles as Record<string, string>
		const oracleCollapse = oracle.collapse as Record<string, boolean>
		const armBCollapse = armB.collapse as Record<string, boolean>
		return {
			itemId: basename(cover.imageId).replace(/\.[a-z0-9]+$/i, ""),
			imagePath: cover.imagePath,
			sides: [
				{
					variantId: ALGORITHM_VERSION,
					fingerprint: { algorithmVersion: ALGORITHM_VERSION, preprocessingVersion: PREPROCESSING_VERSION, gitCommit: oracleCommit, dirty: oracleDirty },
					palette: {
						background: oracleRoles.background,
						surface: oracleRoles.surface,
						foreground: oracleRoles.foreground,
						accent: oracleRoles.accent,
						gradient: oracle.gradient === null ? null : { stops: (oracle.gradient as { hex: string; position: number }[]).map((stop) => ({ color: stop.hex, position: stop.position })) },
						surfaceCollapsed: oracleCollapse.surfaceCollapsed,
						accentCollapsed: oracleCollapse.accentCollapsed,
					},
				},
				{
					variantId: "b-tree-first-0.2.0",
					fingerprint: { algorithmVersion: "b-tree-first-0.2.0", preprocessingVersion: PREPROCESSING_VERSION, gitCommit: armBCommit, dirty: armBDirty },
					palette: {
						background: armBRoles.bg,
						surface: armBRoles.sf,
						foreground: armBRoles.fg,
						accent: armBRoles.ac,
						gradient: stopsOf(armB.gradient) === null ? null : { stops: stopsOf(armB.gradient) },
						surfaceCollapsed: armBCollapse.surfaceCollapsed,
						accentCollapsed: armBCollapse.accentCollapsed,
					},
				},
			],
		}
	})
	const payload = { batchId, purpose: "mechanism", fundedBy: FUNDED_BY, items }
	const dir = resolve(HERE, "review-rounds", batchId)
	fs.mkdirSync(dir, { recursive: true })
	fs.writeFileSync(resolve(dir, "items.json"), `${JSON.stringify(payload, null, "\t")}\n`)
	summary.push({ batchId, items: items.length, classes: covers.reduce<Record<string, number>>((acc, cover) => ({ ...acc, [cover.klass]: (acc[cover.klass] ?? 0) + 1 }), {}) })
	// A per-batch table fragment, pasted into that batch's ROUND.md.
	const table = [
		"| # | cover | class | oracle (bg / sf / fg / ac) | Arm B (bg / sf / fg / ac) | why the oracle differs |",
		"|---|---|---|---|---|---|",
		...covers.map((cover, position) => {
			const oracle = oracleRows.get(cover.imageId) as Record<string, unknown>
			const armB = armBRows.get(cover.imageId) as Record<string, unknown>
			const o = oracle.roles as Record<string, string>
			const b = armB.roles as Record<string, string>
			const why = oracle.why as { role: string; group: string; note: string }[]
			const fg = why.find((line) => line.role === "foreground")
			const accent = why.find((line) => line.role === "accent")
			const short = `${basename(cover.imageId).replace(/\.[a-z0-9]+$/i, "").slice(-8)}`
			return `| ${position + 1} | \`…${short}\` | ${cover.klass} | ${o.background} / ${o.surface} / ${o.foreground} / ${o.accent} | ${b.bg} / ${b.sf} / ${b.fg} / ${b.ac} | fg: ${fg?.group}; accent: ${accent?.group} |`
		}),
	].join("\n")
	fs.writeFileSync(resolve(dir, "ITEMS.md"), `${table}\n`)
})
fs.writeFileSync(resolve(MEASUREMENTS, "staging-summary.json"), `${JSON.stringify({ oracleCommit, oracleDirty, armBCommit, armBDirty, dropped, batches: summary }, null, "\t")}\n`)
console.log(JSON.stringify({ oracleCommit, oracleDirty, armBCommit, armBDirty, dropped, batches: summary }, null, 1))
