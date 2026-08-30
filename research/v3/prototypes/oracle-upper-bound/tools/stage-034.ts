/**
 * Stage the fourth pairwise batch, `pair-034`, from the **second** SAM run — the one another worker
 * is producing over the covers `eval-142` misses (`data/sam/sam-phase3-1-allnouns.jsonl`).
 *
 * These are the covers the experiment actually wanted and could not have: the 13 round-1/round-2
 * covers and the Phase 2 covers carrying the face-as-field and label-logo complaints. They are
 * selected **failing ones first** — the covers both arms were graded `unacceptable`/`weak` on in
 * rounds 1–2, then the commented Phase 2 covers, then anything else the new run covers.
 *
 * Refuses loudly and does nothing if the run file is absent. One process; runs the oracle arm
 * in-process and shells Arm B's own `run-one.ts` in Arm B's worktree, exactly as `run-arm-b.ts` does.
 */
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import { basename, resolve } from "node:path"
import { paletteWithDiagnostics, useMaskRun } from "../src/candidate.ts"
import { loadMaskRun, passesCut } from "../src/masks.ts"
import { ALGORITHM_VERSION, PREPROCESSING_VERSION } from "../src/oracle-constants.ts"
import { imagePathOf, V3_ROOT } from "../src/paths.ts"

const RUN_PATH = "data/sam/sam-phase3-1-allnouns.jsonl"
const HERE = resolve(V3_ROOT, "prototypes/oracle-upper-bound")
const MEASUREMENTS = resolve(HERE, "measurements")
const ARM_B_WORKTREE = resolve(V3_ROOT, "../../../b-tree-first")
const MAX_ITEMS = 10

const absolute = resolve(V3_ROOT, RUN_PATH)
if (!fs.existsSync(absolute)) {
	console.error(`${RUN_PATH} does not exist yet — pair-034 is not stageable. Nothing written.`)
	process.exit(2)
}

/**
 * Priority 1: covers both arms failed in rounds 1–2 (their `RESULTS.md` tables name these as the
 * joint `unacceptable` / `weak` set). Priority 2: the Phase 2 complaint covers this arm exists for.
 */
const FAILING_FIRST = [
	"ab67616d0000b27300094a786a28459646be9b20", // r1#1 + r2#1 unacceptable both arms; face-as-background probe
	"ab67616d0000b273000131a334d00155369bb7b9", // r1#7 + r2#2 unacceptable both arms, undiagnosed
	"ddd8a0e7961edcf8e95b771ae0d9b8c5", // r1#3 + r2#3 weak both arms; false-gradient probe
	"ab67616d00001e02000485aa752a4671880731ca", // r2#5 unacceptable both arms
	"ab67616d0000b273000fe1a62d8cc2643cb2cca1", // r2#7 unacceptable both arms
	"ab67616d00001e02000f9ddb5dfe0c2590bed1b2", // r1#2; "pink is the color of the face of a person"
	"ab67616d0000b273000146db0ad7d43bebdb3152", // "only present in the very small label logo at the bottom"
	"ab67616d00001e020012f9db24c5203787b17bb1", // r2#4
	"ab67616d0000b273000c550197e477cd44a5744f", // r2#6
	"ab67616d00001e0200001073a73e3a949021f65e", // r1#4 missed-gradient probe
]

useMaskRun(RUN_PATH)
const run = loadMaskRun(absolute)
const byStem = new Map([...run.values()].map((cover) => [cover.imageId.replace(/\.[a-z0-9]+$/i, ""), cover]))
const ordered = [
	...FAILING_FIRST.map((stem) => byStem.get(stem)).filter((cover) => cover !== undefined),
	...[...run.values()].filter((cover) => !FAILING_FIRST.includes(cover.imageId.replace(/\.[a-z0-9]+$/i, ""))).sort((first, second) => first.imageId.localeCompare(second.imageId)),
].slice(0, MAX_ITEMS)
const absent = FAILING_FIRST.filter((stem) => !byStem.has(stem))
if (absent.length > 0) console.log(`not in the new run (still needs masks): ${absent.join(", ")}`)

const armBCommit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ARM_B_WORKTREE, encoding: "utf8" }).trim()
const armBDirty = execFileSync("git", ["status", "--porcelain"], { cwd: ARM_B_WORKTREE, encoding: "utf8" }).trim().length > 0
const oracleCommit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: resolve(V3_ROOT, "../.."), encoding: "utf8" }).trim()
const oracleDirty = execFileSync("git", ["status", "--porcelain"], { cwd: resolve(V3_ROOT, "../.."), encoding: "utf8" }).trim().length > 0

const items: Record<string, unknown>[] = []
const rows: string[] = []
const oracleOut: string[] = []
for (const cover of ordered) {
	const stem = cover.imageId.replace(/\.[a-z0-9]+$/i, "")
	let oracle: Awaited<ReturnType<typeof paletteWithDiagnostics>>
	try {
		oracle = await paletteWithDiagnostics(imagePathOf(cover.imagePath), cover.imageId)
	} catch (error) {
		console.log(`ERR oracle ${stem} ${String(error).slice(0, 160)}`)
		continue
	}
	let armB: Record<string, unknown>
	try {
		armB = JSON.parse(execFileSync("node", ["--experimental-strip-types", "research/v3/prototypes/b-tree-first/tools/run-one.ts", cover.imagePath], { cwd: ARM_B_WORKTREE, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })) as Record<string, unknown>
	} catch (error) {
		console.log(`ERR armB ${stem} ${String(error).slice(0, 160)} — dropped, no paired item`)
		continue
	}
	const o = oracle.palette.roles
	const b = armB.roles as Record<string, string>
	const bc = armB.collapse as Record<string, boolean>
	oracleOut.push(JSON.stringify({ stem, imageId: cover.imageId, imagePath: cover.imagePath, roles: { background: o.background.hex, surface: o.surface.hex, foreground: o.foreground.hex, accent: o.accent.hex }, collapse: oracle.palette.collapse, violations: oracle.violations.map((violation) => violation.code), foregroundSource: oracle.foregroundSource, residual: { fraction: Number(oracle.regions.residualFraction.toFixed(4)), relaxation: oracle.regions.diagnostics.residualRelaxation, textMasksFired: oracle.regions.diagnostics.textMasksFired }, field: { form: oracle.field.form, explainedFraction: Number(oracle.field.diagnostics.explainedFraction.toFixed(4)) }, why: oracle.why, masksUsedCount: cover.regions.filter((region) => passesCut(region, cover.cut)).length }))
	items.push({
		itemId: basename(stem),
		imagePath: cover.imagePath,
		sides: [
			{ variantId: ALGORITHM_VERSION, fingerprint: { algorithmVersion: ALGORITHM_VERSION, preprocessingVersion: PREPROCESSING_VERSION, gitCommit: oracleCommit, dirty: oracleDirty }, palette: { background: o.background.hex, surface: o.surface.hex, foreground: o.foreground.hex, accent: o.accent.hex, gradient: oracle.palette.gradient ? { stops: oracle.palette.gradient.stops.map((stop) => ({ color: stop.color.hex, position: stop.position })) } : null, surfaceCollapsed: oracle.palette.collapse.surfaceCollapsed, accentCollapsed: oracle.palette.collapse.accentCollapsed } },
			{ variantId: "b-tree-first-0.2.0", fingerprint: { algorithmVersion: "b-tree-first-0.2.0", preprocessingVersion: PREPROCESSING_VERSION, gitCommit: armBCommit, dirty: armBDirty }, palette: { background: b.bg, surface: b.sf, foreground: b.fg, accent: b.ac, gradient: Array.isArray(armB.gradient) ? { stops: (armB.gradient as string[]).map((entry) => ({ color: entry.split("@")[0], position: Number(entry.split("@")[1]) })) } : null, surfaceCollapsed: bc.surfaceCollapsed, accentCollapsed: bc.accentCollapsed } },
		],
	})
	const accentLine = oracle.why.find((line) => line.role === "accent")
	rows.push(`| ${items.length} | \`…${stem.slice(-8)}\` | ${o.background.hex} / ${o.surface.hex} / ${o.foreground.hex} / ${o.accent.hex} | ${b.bg} / ${b.sf} / ${b.fg} / ${b.ac} | bg/sf: field reader on ${(oracle.regions.residualFraction * 100).toFixed(0)}% residual, fit explained ${(oracle.field.diagnostics.explainedFraction * 100).toFixed(0)}% of it, form ${oracle.field.form}; fg: ${oracle.foregroundSource}; accent: ${oracle.palette.collapse.accentCollapsed ? "collapsed" : `subject (${accentLine?.labels.slice(0, 3).join(", ")})`} |`)
	console.log(`ok ${stem} ${o.background.hex}/${o.surface.hex}/${o.foreground.hex}/${o.accent.hex} vs ${b.bg}/${b.sf}/${b.fg}/${b.ac}`)
}

const dir = resolve(HERE, "review-rounds", "pair-034")
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(resolve(dir, "items.json"), `${JSON.stringify({ batchId: "pair-034", purpose: "mechanism", fundedBy: ["v-msp1who6-06e3dd29", "v-msp1ib2f-de9a78d4", "v-msp1tg8s-537e231c"], items }, null, "\t")}\n`)
fs.writeFileSync(resolve(MEASUREMENTS, "oracle-set-034.jsonl"), `${oracleOut.join("\n")}\n`)
fs.writeFileSync(resolve(dir, "ROUND.md"), `# Upper-bound experiment — pairwise round \`pair-034\` (${items.length} items)

**Staged, not pushed.** These are **the covers the experiment wanted and could not have**: the
round-1/round-2 covers both arms failed, and the Phase 2 covers carrying the face-as-field and
label-logo complaints. Masks come from the second SAM run, \`${RUN_PATH}\`.

Same sides, same claim, same machinery as \`pair-031\`..\`pair-033\` — read that ROUND.md for both.
**This batch is the one where the brief's original bar is answerable:** *the oracle side preferred on
≥ 2/3 of the items where Arm B was weak or unacceptable in rounds 1–2.*

| # | cover | oracle (bg / sf / fg / ac) | Arm B (bg / sf / fg / ac) | which mask decided what |
|---|---|---|---|---|
${rows.join("\n")}

${absent.length > 0 ? `**Still needs masks:** ${absent.join(", ")}.\n` : ""}
`)
console.log(`staged pair-034 with ${items.length} items`)
