/**
 * Arm A — foreground instability attribution (the P2 dither-autopsy pattern). For every robustness
 * trial where the foreground moved, re-run the candidate on both sides and classify the move:
 *
 *   (a) partition — the winning foreground family of one side has no eligible family within
 *       `sameColorBar` on the other side (split/merge across the bar, or an eligibility flip:
 *       sub-share `a-elig` when it exists there but is ineligible);
 *   (c) feasibility — both foreground families exist and are eligible on both sides, but the
 *       relaxation state differs, or side A's foreground fails the text floor against side B's
 *       published field (or vice versa);
 *   (b) order — both exist, both eligible, both feasible on both sides: the text/legibility/mass
 *       order named a different family.
 *
 * Also records whether the field pair moved on that trial (the reference for (c)).
 * Usage, from `research/v3`: node --experimental-strip-types prototypes/a-field-first/attribute-fg.ts <robustness.json> [limit]
 */
import { readFileSync } from "node:fs"
import { sameColorBar, okLabDistance } from "../../src/contract/color.ts"
import { minRawContrastOverRamp } from "../../src/contract/ramp.ts"
import type { GradientStop, PaletteColor } from "../../src/contract/types.ts"
import { analyzeImage } from "./candidate.ts"
import type { Family } from "./src/figure.ts"

const report = JSON.parse(readFileSync(process.argv[2], "utf8"))
const limit = process.argv[3] ? Number(process.argv[3]) : Infinity
const trials = report.disagreements.filter((t: any) => t.comparison.comparisons.some((c: any) => c.role === "foreground" && !c.same)).slice(0, limit)

const stopsOf = (p: any): GradientStop[] => p.gradient ? p.gradient.stops : [{ color: p.roles.background, position: 0 }, { color: p.roles.surface, position: 1 }]
const contrastOf = (c: PaletteColor, stops: GradientStop[]) => { const e = minRawContrastOverRamp(c, stops); return e === null ? 0 : Math.abs(e.raw) }
const matchIn = (f: Family, fams: readonly Family[]) => fams.find((g) => okLabDistance(f.lab, g.lab) < sameColorBar(f.color, g.color)) ?? null

const counts: Record<string, number> = { a: 0, "a-elig": 0, b: 0, c: 0, "c-state": 0, "c-floor": 0, "escape": 0, err: 0 }
let fieldMoved = 0
let n = 0
for (const t of trials) {
	try {
		const A: any = await analyzeImage(t.leftPath)
		const B: any = await analyzeImage(t.rightPath)
		n += 1
		const fieldA = [A.palette.roles.background.hex, A.palette.roles.surface.hex].join()
		const fieldB = [B.palette.roles.background.hex, B.palette.roles.surface.hex].join()
		const fieldSame = t.comparison.comparisons.filter((c: any) => c.role === "background" || c.role === "surface").every((c: any) => c.same)
		if (!fieldSame) fieldMoved += 1
		const fgA: Family | null = A.figure.foreground
		const fgB: Family | null = B.figure.foreground
		let cls: string
		if (fgA === null || fgB === null) cls = "escape"
		else {
			const aInB = matchIn(fgA, B.figure.families)
			const bInA = matchIn(fgB, A.figure.families)
			if (aInB === null || bInA === null) cls = "a"
			else if (!aInB.eligible || !bInA.eligible) cls = "a-elig"
			else if (A.figure.state !== B.figure.state) cls = "c-state"
			else {
				const floor = A.palette.contrast.minTextContrast.effectiveRawMagnitude
				const aOnB = contrastOf(fgA.color, stopsOf(B.palette))
				const bOnA = contrastOf(fgB.color, stopsOf(A.palette))
				cls = aOnB < floor || bOnA < floor ? "c-floor" : "b"
			}
		}
		counts[cls] += 1
		process.stdout.write(JSON.stringify({ trial: t.trialId, kind: t.kind, arm: t.arm, cls, fieldSame, fgA: fgA?.color.hex ?? null, fgB: fgB?.color.hex ?? null, textA: fgA?.textLike ?? null, textB: fgB?.textLike ?? null, stateA: A.figure.state, stateB: B.figure.state, famA: A.figure.families.filter((f: Family) => f.eligible).length, famB: B.figure.families.filter((f: Family) => f.eligible).length }) + "\n")
	} catch (error) {
		counts.err += 1
		process.stdout.write(JSON.stringify({ trial: t.trialId, error: String(error).slice(0, 160) }) + "\n")
	}
}
process.stderr.write(`n=${n} fieldMoved=${fieldMoved} ${JSON.stringify(counts)}\n`)
