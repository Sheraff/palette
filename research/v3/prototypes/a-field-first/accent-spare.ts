// Arm A — recount accent collapses against the contract's own accent test: a "true spare" is an eligible family, not the
// foreground, visible under the accent conjunction over the published ramp, separated from the foreground by
// FOREGROUND_ACCENT_SEPARATION_DISTANCE, and distinct from every published colour by sameColorBar.
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { colorDistance, okLabDistance, okLabFromColor, sameColorBar } from "../../src/contract/color.ts"
import { ACCENT_FUNCTIONAL_DISTANCE, FOREGROUND_ACCENT_SEPARATION_DISTANCE } from "../../src/contract/constants.ts"
import { firstInvisibleAccentOnRamp } from "../../src/contract/ramp.ts"
import { analyzeImage } from "./candidate.ts"
const REPO_ROOT = resolve(import.meta.dirname, "../../../..")
const paths: string[] = []
for (const line of (await readFile(resolve(process.argv[2]), "utf8")).split("\n")) { const t = line.trim(); if (t && !t.startsWith("#")) paths.push(t) }
let n = 0, collapsed = 0, trueSpare = 0, barSpare = 0, invisibleOnly = 0, separationOnly = 0, noFg = 0
for (const rel of paths) {
	const a: any = await analyzeImage(resolve(REPO_ROOT, rel)); n++
	const p = a.palette
	if (!p.collapse.accentCollapsed) continue
	collapsed++
	if (!a.figure.foreground) { noFg++; continue }
	const floor = p.contrast.minAccentContrast.effectiveRawMagnitude
	const stops = p.gradient ? p.gradient.stops : [{ color: p.roles.background, position: 0 }, { color: p.roles.surface, position: 1 }]
	const published = [p.roles.background, p.roles.surface, p.roles.foreground]
	const fams = a.figure.families.filter((f: any) => f.eligible && f.id !== a.figure.foreground.id && published.every((c: any) => okLabDistance(f.lab, okLabFromColor(c)) >= sameColorBar(f.color, c)))
	if (fams.length > 0) barSpare++
	const visible = fams.filter((f: any) => firstInvisibleAccentOnRamp(f.color, stops, floor, ACCENT_FUNCTIONAL_DISTANCE) === null)
	const separated = visible.filter((f: any) => colorDistance(f.color, p.roles.foreground) >= FOREGROUND_ACCENT_SEPARATION_DISTANCE)
	if (fams.length > 0 && visible.length === 0) invisibleOnly++
	if (visible.length > 0 && separated.length === 0) separationOnly++
	if (separated.length > 0) { trueSpare++; console.log("TRUE SPARE", rel, separated.map((f: any) => f.color.hex)) }
}
console.log(JSON.stringify({ n, accentCollapsed: collapsed, noForeground: noFg, spareByBar: barSpare, refusedByAccentConjunction: invisibleOnly, refusedByFgSeparation: separationOnly, trueSpare }))
