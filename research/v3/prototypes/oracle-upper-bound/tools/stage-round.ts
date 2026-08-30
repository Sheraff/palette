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

function roundDoc(batchId: string, itemCount: number, table: string): string {
	return `# Upper-bound experiment — pairwise round \`${batchId}\` (${itemCount} items)

**Staged, not pushed.** Payload: \`items.json\`, in the review server's push schema
(\`research/v3/src/review-server/README.md\`, "Pushing a batch"). \`itemId\` is the artwork stem;
\`variantId\` appears only in the payload and is hidden by the server's per-batch salt.

**Kind:** pairwise, \`purpose: "mechanism"\` — the round tests a mechanism, not a candidate for
integration.

## Sides

| side | what it is |
|---|---|
| \`${ALGORITHM_VERSION}\` | this arm, at \`${oracleCommit}\`${oracleDirty ? " (dirty)" : ""}. Given the dev-time oracle's SAM masks and VLM labels; **dev-time only, ships nothing**. |
| \`b-tree-first-0.2.0\` | Arm B's own default, unmodified, run in its own worktree at \`${armBCommit}\`${armBDirty ? " (dirty: \`data/honesty/*\` and \`measurements/surface-census.jsonl\` only — nothing under \`prototypes/b-tree-first/src/\`)" : ""}. |

Both sides use the same contract machinery — feasibility, the relaxation ladder, exact-pixel
publication and hard-mode validation are Arm B's code, copied into this arm with \`PROVENANCE:\`
headers. A difference between the two palettes on one cover is a difference in **evidence**, not in
machinery.

## The claim under test — corrected 2026-08-30, and this is not the claim the first staging carried

The first version of this arm assumed the residual **was** the background and read its colour. That
is ruling **R-3**, and \`oracle/sam/RESIDUAL_PURITY_VERDICT.md\` measured it and did **not adopt** it,
twice: stratum-reweighted pure-field **0.24** (round 1) and **0.40–0.56** (round 2) against a
pre-registered **0.75** bar, the reviewer describing a typical residual as *"mostly field with a
flame/caption left in it"*. The claim staged here is the narrower, genuinely new one:

> **With the figure removed, does the existing field reader find the ground?**

So the masks are used to **subtract** (subject, text, badge), and **Arm B's own field reader** — the
robust Tukey fit, the flat / two-block / ramp decision, the bg and surface picks — runs on what is
left. Nothing in this arm asserts that a residual pixel is field: the fit decides, and its
rejections are what \`isFigure\` reads. Measured over the 30-cover set, the fit explains a **mean
50.7%** of the residual, so roughly half of what survives subtraction is still figure to the
machinery that has to publish.

**Reading the "fit explained N%" column:** a low number is not a failure. On a hard-edged two-colour
field an affine surface explains almost nothing and Arm B's machinery correctly reads *two-block*
or *flat* from pigment areas instead. The number matters on the covers that publish a **ramp**.

## The pre-registered bars

**The brief's bar cannot be evaluated as written.** It reads: *oracle side preferred on ≥ 2/3 of
items where Arm B was weak/unacceptable in rounds 1–2.* Measured: **0 of the 13 round-1/round-2
covers carry SAM masks**, and only 1 of the 35 Phase-2 covers the reviewer has commented on does
(\`…76a6b67d\`, in \`pair-033\`). The covers carrying the *face-as-field* and *label-logo* complaints
have no masks; they are listed as "needs masks" in \`../../STATE.md\`. A fourth batch \`pair-034\` is
reserved for them and will be staged when \`data/sam/sam-phase3-1-allnouns.jsonl\` exists.

Bars for this round, on the class-analogue question, pre-registered before release:

- **Primary:** the oracle side is preferred on **≥ 2/3 of items across the three batches** (≥ 20 of
  29). Below that, perfect object information does not buy right role assignment.
- **Secondary, and it carries the diagnosis:** on the **21 items whose foreground came from a text
  mask**, the oracle is preferred on ≥ 2/3. If the primary bar fails and this one passes, object
  perception fixes the *foreground* and the field complaints have another cause.
- **The field bar, which is what correction 1 makes askable:** on items where the two sides disagree
  about the **background**, the oracle side is preferred on ≥ 2/3. That is the direct test of "with
  the figure removed, the existing field reader finds the ground".
- **Falsifier:** oracle preferred on **< 1/2** of items ⇒ the hypothesis is refused for this corpus
  and the plain-code arms should stop reaching for object perception.

## Items

${table}

## What is not in this round

- **No \`frame\` cover, and no frame rule.** SAM sees things and a frame is not a thing: \`frame\`
  clears the run's calibrated cut on **zero** of the 142 masked covers, so the concept was dropped
  from the design rather than left as code that never runs. **The frame-steals-the-ground class
  stays algorithmic** and this round says nothing about it.
- **The text arm leaks.** 5 of the 30 covers have **zero** text masks above the cut, and the
  foreground falls back to Arm B's rule on **9 of 30** (7 no-text-colour, 2 text-colour-infeasible).
  Every fallback is named in the table, so a foreground complaint can be attributed to the rule or
  to the leak.
- **\`images/artofficial.jpg\`** (1000x1000) is dropped: Arm B's HEAD default runs out of heap on it,
  so no paired item exists. A finding about Arm B's cost, recorded in \`../../STATE.md\`.

## Staging facts

- Oracle side: \`measurements/oracle-set.jsonl\`, 30/30 covers, **0 contract violations** in hard mode
  with source support, ~22 s total in one process. Residual relaxations fired on 0 covers.
- Arm B side: \`measurements/arm-b-set.jsonl\`, 29/30 (1 out-of-heap), 0 violations on the 29.
- Badge colours (label logo, emblem, sticker, watermark, parental advisory, barcode) take **no**
  seat: 0 items publish one, against 2 in the first staging (\`measurements/corrections-diff.md\`).
- Nothing was tuned on these covers: no constant was set or moved after running them.
`
}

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
		"| # | cover | class | oracle (bg / sf / fg / ac) | Arm B (bg / sf / fg / ac) | which mask decided what |",
		"|---|---|---|---|---|---|",
		...covers.map((cover, position) => {
			const oracle = oracleRows.get(cover.imageId) as Record<string, unknown>
			const armB = armBRows.get(cover.imageId) as Record<string, unknown>
			const o = oracle.roles as Record<string, string>
			const b = armB.roles as Record<string, string>
			const why = oracle.why as { role: string; group: string; labels: string[] }[]
			const residual = oracle.residual as Record<string, number | string>
			const field = oracle.field as Record<string, number | string>
			const collapse = oracle.collapse as Record<string, boolean>
			const source = oracle.foregroundSource as string
			const at = (role: string) => why.find((line) => line.role === role)
			const labels = (role: string): string => {
				const found = at(role)?.labels ?? []
				return found.length > 0 ? ` (${found.slice(0, 3).join(", ")})` : ""
			}
			const fg = source === "text-mask" ? `**text**${labels("foreground")}` : source === "fallback-no-text-pigment" ? `no text colour survived — Arm B's rule, from the ${at("foreground")?.group}` : source === "fallback-text-infeasible" ? `text present but infeasible — Arm B's rule, from the ${at("foreground")?.group}` : "escape literal"
			const accent = collapse.accentCollapsed ? "collapsed — no eligible subject colour" : `**subject**${labels("accent")}`
			const residualPercent = ((residual.fraction as number) * 100).toFixed(0)
			const explainedPercent = ((field.explainedFraction as number) * 100).toFixed(0)
			const short = `${basename(cover.imageId).replace(/\.[a-z0-9]+$/i, "").slice(-8)}`
			return `| ${position + 1} | \`…${short}\` | ${cover.klass} | ${o.background} / ${o.surface} / ${o.foreground} / ${o.accent} | ${b.bg} / ${b.sf} / ${b.fg} / ${b.ac} | bg/sf: field reader on ${residualPercent}% residual, fit explained ${explainedPercent}% of it, form ${field.form}; fg: ${fg}; accent: ${accent} |`
		}),
	].join("\n")
	fs.writeFileSync(resolve(dir, "ROUND.md"), roundDoc(batchId, items.length, table))
})
fs.writeFileSync(resolve(MEASUREMENTS, "staging-summary.json"), `${JSON.stringify({ oracleCommit, oracleDirty, armBCommit, armBDirty, dropped, batches: summary }, null, "\t")}\n`)
console.log(JSON.stringify({ oracleCommit, oracleDirty, armBCommit, armBDirty, dropped, batches: summary }, null, 1))
