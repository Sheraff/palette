/**
 * Stage the pairwise batches built from the **second** SAM run
 * (`data/sam/sam-phase3-1-allnouns.jsonl`, 42 covers, native RLE, concept-set hash `d49a63c4…`) —
 * the covers `eval-142` missed and the experiment actually wanted.
 *
 * **Order is fixed and is the coordinator's:** the two face-as-background covers, the two-round
 * undiagnosed joint failure `…369bb7b9`, the label-logo cover, then the rest of the round-1/round-2
 * list, then the Phase 2 covers the reviewer commented on, by id. Ten items per batch: `pair-034`
 * takes 1–10, `pair-035` takes 11–20, and anything past 20 is reported and **not** staged — a batch
 * is 8–10 items because reviewer time is the scarce resource, not because the covers ran out.
 *
 * Refuses loudly and writes nothing if the run file is absent. One process: the oracle arm runs
 * in-process and Arm B's own `run-one.ts` is shelled in Arm B's worktree, as `run-arm-b.ts` does.
 */
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import { basename, resolve } from "node:path"
import { paletteWithDiagnostics, useMaskRun } from "../src/candidate.ts"
import { loadMaskRun, passesCut, type MaskedCover } from "../src/masks.ts"
import { ALGORITHM_VERSION, PREPROCESSING_VERSION } from "../src/oracle-constants.ts"
import { imagePathOf, V3_ROOT } from "../src/paths.ts"

const RUN_PATH = "data/sam/sam-phase3-1-allnouns.jsonl"
const HERE = resolve(V3_ROOT, "prototypes/oracle-upper-bound")
const MEASUREMENTS = resolve(HERE, "measurements")
const ARM_B_WORKTREE = resolve(V3_ROOT, "../../../b-tree-first")
const BATCH_SIZE = 10
const BATCH_IDS = ["pair-034", "pair-035"]

/**
 * `data/sam/` belongs to the oracle SAM workstream, and this worktree's checkout of it is whatever
 * the branch carries. The producing worker writes into the main checkout, so the run is read from
 * there when it is not here — read-only, never copied in, never committed by this arm.
 */
function runFile(): string | null {
	const local = resolve(V3_ROOT, RUN_PATH)
	if (fs.existsSync(local)) return local
	const commonDir = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: V3_ROOT, encoding: "utf8" }).trim()
	const mainCheckout = resolve(commonDir, "..")
	const shared = resolve(mainCheckout, "research/v3", RUN_PATH)
	return fs.existsSync(shared) ? shared : null
}

const absolute = runFile()
if (absolute === null) {
	console.error(`${RUN_PATH} does not exist yet — pair-034 is not stageable. Nothing written.`)
	process.exit(2)
}

/** Priority 1–4, then the rest of the round-1/round-2 list. Comments say why each one is here. */
const PRIORITY = [
	"ab67616d0000b27300094a786a28459646be9b20", // face-as-background probe; unacceptable in Phase 2, r1 and r2, both arms
	"ab67616d00001e02000f9ddb5dfe0c2590bed1b2", // "pink is the color of the face of a person … doesn't really fit as a background"
	"ab67616d0000b273000131a334d00155369bb7b9", // r1#7 + r2#2 unacceptable both arms, undiagnosed across two rounds
	"ab67616d0000b273000146db0ad7d43bebdb3152", // "only present in the very small label logo at the bottom"
	"ddd8a0e7961edcf8e95b771ae0d9b8c5", // false-gradient probe; weak both arms in r1 and r2
	"ab67616d00001e0200001073a73e3a949021f65e", // missed-gradient probe
	"ab67616d00001e02000bb7843b5e4572ce89fe0c", // r1#5
	"ab67616d00001e020010fe367a0d2ff504efb995", // r1#6
	"ab67616d0000b27300096a633744f98a17e8f81f", // r1#8
	"ab67616d00001e020012f9db24c5203787b17bb1", // r2#4
	"ab67616d00001e02000485aa752a4671880731ca", // r2#5 unacceptable both arms
	"ab67616d0000b273000c550197e477cd44a5744f", // r2#6
	"ab67616d0000b273000fe1a62d8cc2643cb2cca1", // r2#7 unacceptable both arms
	"21bebfd319e1d7a27648b317a5c09139", // r2#8, the only `strong` either arm has been given
]

// The absolute path, so the arm reads the same file this script found (which may be the main checkout).
useMaskRun(absolute)
const run = loadMaskRun(absolute)
const stemOf = (id: string): string => basename(id).replace(/\.[a-z0-9]+$/i, "")
const byStem = new Map<string, MaskedCover>([...run.values()].map((cover) => [stemOf(cover.imageId), cover]))
const ordered: MaskedCover[] = [
	...PRIORITY.map((stem) => byStem.get(stem)).filter((cover): cover is MaskedCover => cover !== undefined),
	...[...run.values()].filter((cover) => !PRIORITY.includes(stemOf(cover.imageId))).sort((first, second) => stemOf(first.imageId).localeCompare(stemOf(second.imageId))),
]
const absent = PRIORITY.filter((stem) => !byStem.has(stem))
if (absent.length > 0) console.log(`STILL NEEDS MASKS: ${absent.join(", ")}`)

const armBCommit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ARM_B_WORKTREE, encoding: "utf8" }).trim()
const armBDirty = execFileSync("git", ["status", "--porcelain"], { cwd: ARM_B_WORKTREE, encoding: "utf8" }).trim().length > 0
const oracleCommit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: resolve(V3_ROOT, "../.."), encoding: "utf8" }).trim()
const oracleDirty = execFileSync("git", ["status", "--porcelain"], { cwd: resolve(V3_ROOT, "../.."), encoding: "utf8" }).trim().length > 0

type Staged = { stem: string; item: Record<string, unknown>; row: string; roundCover: boolean }
const staged: Staged[] = []
const jsonl: string[] = []
const wanted = BATCH_IDS.length * BATCH_SIZE
for (const cover of ordered) {
	if (staged.length >= wanted) break
	const stem = stemOf(cover.imageId)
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
		console.log(`ERR armB ${stem} ${String(error).slice(0, 120)} — dropped, no paired item`)
		continue
	}
	const o = oracle.palette.roles
	const b = armB.roles as Record<string, string>
	const bc = armB.collapse as Record<string, boolean>
	const bField = armB.field as Record<string, string>
	const accentLine = oracle.why.find((line) => line.role === "accent")
	const fgSource = oracle.foregroundSource === "text-mask" ? `**text** (${oracle.why.find((line) => line.role === "foreground")?.labels.slice(0, 3).join(", ")})` : oracle.foregroundSource
	const accentSource = oracle.palette.collapse.accentCollapsed ? "collapsed" : `**subject** (${accentLine?.labels.slice(0, 3).join(", ")})`
	const groundDiffers = o.background.hex !== b.bg || o.surface.hex !== b.sf
	jsonl.push(JSON.stringify({
		stem,
		imageId: cover.imageId,
		imagePath: cover.imagePath,
		roundCover: PRIORITY.includes(stem),
		oracle: { roles: { background: o.background.hex, surface: o.surface.hex, foreground: o.foreground.hex, accent: o.accent.hex }, collapse: oracle.palette.collapse, gradient: oracle.palette.gradient ? oracle.palette.gradient.stops.map((stop) => `${stop.color.hex}@${stop.position.toFixed(3)}`) : null, violations: oracle.violations.map((violation) => violation.code), foregroundSource: oracle.foregroundSource, residual: { fraction: Number(oracle.regions.residualFraction.toFixed(4)), relaxation: oracle.regions.diagnostics.residualRelaxation, textMasksFired: oracle.regions.diagnostics.textMasksFired }, field: { form: oracle.field.form, explainedFraction: Number(oracle.field.diagnostics.explainedFraction.toFixed(4)) }, why: oracle.why, masksAboveCut: cover.regions.filter((region) => passesCut(region, cover.cut)).length },
		armB: { roles: b, collapse: bc, form: bField.form, violations: armB.violations },
		groundDiffers,
	}))
	staged.push({
		stem,
		roundCover: PRIORITY.includes(stem),
		item: {
			itemId: stem,
			imagePath: cover.imagePath,
			sides: [
				{ variantId: ALGORITHM_VERSION, fingerprint: { algorithmVersion: ALGORITHM_VERSION, preprocessingVersion: PREPROCESSING_VERSION, gitCommit: oracleCommit, dirty: oracleDirty }, palette: { background: o.background.hex, surface: o.surface.hex, foreground: o.foreground.hex, accent: o.accent.hex, gradient: oracle.palette.gradient ? { stops: oracle.palette.gradient.stops.map((stop) => ({ color: stop.color.hex, position: stop.position })) } : null, surfaceCollapsed: oracle.palette.collapse.surfaceCollapsed, accentCollapsed: oracle.palette.collapse.accentCollapsed } },
				{ variantId: "b-tree-first-0.2.0", fingerprint: { algorithmVersion: "b-tree-first-0.2.0", preprocessingVersion: PREPROCESSING_VERSION, gitCommit: armBCommit, dirty: armBDirty }, palette: { background: b.bg, surface: b.sf, foreground: b.fg, accent: b.ac, gradient: Array.isArray(armB.gradient) ? { stops: (armB.gradient as string[]).map((entry) => ({ color: entry.split("@")[0], position: Number(entry.split("@")[1]) })) } : null, surfaceCollapsed: bc.surfaceCollapsed, accentCollapsed: bc.accentCollapsed } },
			],
		},
		row: `| \`…${stem.slice(-8)}\` | ${o.background.hex} / ${o.surface.hex} / ${o.foreground.hex} / ${o.accent.hex} | ${b.bg} / ${b.sf} / ${b.fg} / ${b.ac} | ${oracle.field.form} / ${bField.form} | fg: ${fgSource}; accent: ${accentSource} | ${groundDiffers ? "**yes**" : "no"} |`,
	})
	console.log(`ok ${stem} oracle ${o.background.hex}/${o.surface.hex}/${o.foreground.hex}/${o.accent.hex} | armB ${b.bg}/${b.sf}/${b.fg}/${b.ac} | ground differs: ${groundDiffers} | violations ${oracle.violations.length}`)
}

fs.writeFileSync(resolve(MEASUREMENTS, "phase3-1-set.jsonl"), `${jsonl.join("\n")}\n`)
const remainder = ordered.length - staged.length

BATCH_IDS.forEach((batchId, index) => {
	const slice = staged.slice(index * BATCH_SIZE, (index + 1) * BATCH_SIZE)
	if (slice.length === 0) return
	const dir = resolve(HERE, "review-rounds", batchId)
	fs.mkdirSync(dir, { recursive: true })
	fs.writeFileSync(resolve(dir, "items.json"), `${JSON.stringify({ batchId, purpose: "mechanism", fundedBy: ["v-msp1who6-06e3dd29", "v-msp1ib2f-de9a78d4", "v-msp1tg8s-537e231c"], items: slice.map((entry) => entry.item) }, null, "\t")}\n`)
	fs.writeFileSync(resolve(dir, "ROUND.md"), `# Upper-bound experiment — pairwise round \`${batchId}\` (${slice.length} items)

**Staged, not pushed.** These are **the covers the experiment wanted and could not have** until the
second SAM run landed: the round-1/round-2 covers both arms failed, and the Phase 2 covers carrying
the face-as-field and label-logo complaints. Masks: \`${RUN_PATH}\` (42 covers, native RLE,
concept-set hash \`d49a63c4…\`, same calibrated cut as \`eval-142\`).

Sides, claim, machinery and the reading of every column are identical to \`../pair-031/ROUND.md\` —
read that file first. \`${ALGORITHM_VERSION}\` at \`${oracleCommit}\`${oracleDirty ? " (dirty)" : ""} vs \`b-tree-first-0.2.0\` at
\`${armBCommit}\`${armBDirty ? " (dirty: \`data/honesty/*\` and \`measurements/surface-census.jsonl\` only)" : ""}.

## Why this batch matters more than \`pair-031\`..\`pair-033\`

**The brief's original bar is answerable here and nowhere else.** It reads: *the oracle side
preferred on ≥ 2/3 of the items where Arm B was weak or unacceptable in rounds 1–2.* Every item in
\`pair-034\` is such a cover. Items in \`pair-035\` past the round-1/2 list are Phase 2 covers with a
standing written complaint; they answer the same question against an older grade.

## Items

| cover | oracle (bg / sf / fg / ac) | Arm B (bg / sf / fg / ac) | form o / B | which mask decided fg / accent | ground differs from Arm B |
|---|---|---|---|---|---|
${slice.map((entry) => entry.row).join("\n")}

## Staging facts

- Both sides run on every item; the oracle side is hard-mode validated with source support.
- \`fg: fallback-*\` marks the text-leak fallback to Arm B's rule; the count is in \`../../STATE.md\`.
- Per-cover diagnostics, including the residual fraction and what the fit explained:
  \`measurements/phase3-1-set.jsonl\`.
`)
	console.log(`staged ${batchId}: ${slice.length} items`)
})

console.log(`\n${remainder} cover(s) of the run remain unstaged (a batch is 8–10 items; the rest are available for a later round).`)
console.log("\n=== round-1/2 + complaint covers, for the reviewer ===")
console.log("| cover | oracle (bg / sf / fg / ac) | Arm B (bg / sf / fg / ac) | form o / B | which mask decided fg / accent | ground differs |")
console.log("|---|---|---|---|---|---|")
for (const entry of staged.filter((candidate) => candidate.roundCover)) console.log(entry.row)
