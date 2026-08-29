/**
 * Arm A — watch item: how often does a collapse fire while a second distinct eligible family with
 * real support exists? Runs the candidate over a set and, per cover, records the collapse flags,
 * the eligible families, and whether an eligible family exists that is distinct (beyond
 * `sameColorBar`) from every published colour. Count, no fix. Run from `research/v3`.
 */
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { okLabFromColor, okLabDistance, sameColorBar } from "../../src/contract/color.ts"
import { analyzeImage } from "./candidate.ts"
import type { Family } from "./src/figure.ts"

const REPO_ROOT = resolve(import.meta.dirname, "../../../..")
const paths: string[] = []
for (const setFile of process.argv.slice(2)) for (const line of (await readFile(resolve(setFile), "utf8")).split("\n")) { const t = line.trim(); if (t && !t.startsWith("#")) paths.push(t) }

let n = 0, surfaceCollapsed = 0, accentCollapsed = 0, surfaceWithSpare = 0, accentWithSpare = 0
for (const rel of paths) {
	try {
		const a: any = await analyzeImage(resolve(REPO_ROOT, rel))
		n += 1
		const p = a.palette
		const published = [p.roles.background, p.roles.surface, p.roles.foreground, p.roles.accent]
		const spare = (a.figure.families as Family[]).filter((f) => f.eligible && published.every((c) => okLabDistance(f.lab, okLabFromColor(c)) >= sameColorBar(f.color, c)))
		const sc = p.collapse.surfaceCollapsed, ac = p.collapse.accentCollapsed
		if (sc) { surfaceCollapsed += 1; if (spare.length > 0) surfaceWithSpare += 1 }
		if (ac) { accentCollapsed += 1; if (spare.length > 0) accentWithSpare += 1 }
		process.stdout.write(JSON.stringify({ image: rel, surfaceCollapsed: sc, accentCollapsed: ac, state: a.figure.state, eligible: (a.figure.families as Family[]).filter((f) => f.eligible).length, spare: spare.map((f) => ({ hex: f.color.hex, mass: +f.massFraction.toFixed(4), span: +f.span.toFixed(3) })) }) + "\n")
	} catch (error) {
		process.stdout.write(JSON.stringify({ image: rel, error: String(error).slice(0, 160) }) + "\n")
	}
}
process.stderr.write(`n=${n} surfaceCollapsed=${surfaceCollapsed} (with a spare distinct eligible family: ${surfaceWithSpare}) accentCollapsed=${accentCollapsed} (with spare: ${accentWithSpare})\n`)
