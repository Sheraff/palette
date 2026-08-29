/**
 * Diagnostics sweep: run the candidate over a set file, write one JSONL line per cover with the
 * decisions and timings, and print a summary. Sequential (timings are per-cover wall time).
 *
 *     node --experimental-strip-types tools/sweep.ts --set <set.txt> --out <file.jsonl>
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { dirname, isAbsolute, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { paletteWithDiagnostics } from "../src/candidate.ts"

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, "../../../../..")
const args = process.argv.slice(2)
const setPath = args[args.indexOf("--set") + 1]
const outPath = args[args.indexOf("--out") + 1]
const lines = readFileSync(resolve(setPath), "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
const rows: Record<string, unknown>[] = []
for (const line of lines) {
	const path = isAbsolute(line) ? line : resolve(REPO, line)
	const started = performance.now()
	try {
		const d = await paletteWithDiagnostics(path)
		const r = d.palette.roles
		rows.push({
			imagePath: line, width: d.image.width, height: d.image.height, ms: Math.round(performance.now() - started),
			roles: { background: r.background.hex, surface: r.surface.hex, foreground: r.foreground.hex, accent: r.accent.hex },
			gradient: d.palette.gradient ? d.palette.gradient.stops.map((s) => s.color.hex) : null,
			collapse: d.palette.collapse, escape: d.palette.escape ?? null,
			violations: d.violations.map((v) => v.code),
			form: d.field.form, forms: d.field.forms, field: d.field.diagnostics,
			canvas: { node: d.canvas.node, steps: d.canvas.steps.length, stoppedAtShare: d.canvas.stoppedAtShare, floorBound: d.canvas.floorBound, enclosureBound: d.canvas.enclosureBound },
			counts: { nodes: d.lanes.map((l) => l.tree.nodeCount), retained: d.retentions.map((x) => x.retained.length), patches: d.partition.patches.length, pigments: d.pigments.length },
			seating: d.seating.diagnostics, guideStopInserted: d.guideStop ? d.guideStop.inserted !== null : null,
			timings: Object.fromEntries(Object.entries(d.timings).map(([k, v]) => [k, Math.round(v)])),
		})
	} catch (error) {
		rows.push({ imagePath: line, error: (error as Error).message, ms: Math.round(performance.now() - started) })
	}
	process.stderr.write(".")
}
mkdirSync(dirname(resolve(outPath)), { recursive: true })
writeFileSync(resolve(outPath), rows.map((r) => JSON.stringify(r)).join("\n") + "\n")
const ok = rows.filter((r) => !("error" in r))
const hist = (key: (r: Record<string, unknown>) => string): Record<string, number> => {
	const h: Record<string, number> = {}
	for (const r of ok) h[key(r)] = (h[key(r)] ?? 0) + 1
	return h
}
console.log(JSON.stringify({
	covers: rows.length, errors: rows.length - ok.length,
	violationsFree: ok.filter((r) => (r.violations as string[]).length === 0).length,
	violationCodes: hist((r) => (r.violations as string[]).join(",") || "none"),
	forms: hist((r) => r.form as string),
	decidedBy: hist((r) => (r.seating as { decidedBy: string }).decidedBy),
	textFound: ok.filter((r) => (r.seating as { textPigments: number[] }).textPigments.length > 0).length,
	canvasDescended: ok.filter((r) => (r.canvas as { steps: number }).steps > 0).length,
	accentCollapsed: ok.filter((r) => (r.collapse as { accentCollapsed: boolean }).accentCollapsed).length,
	surfaceCollapsed: ok.filter((r) => (r.collapse as { surfaceCollapsed: boolean }).surfaceCollapsed).length,
	escapes: ok.filter((r) => r.escape).length,
	msMedian: ok.map((r) => r.ms as number).sort((a, b) => a - b)[ok.length >> 1],
}, null, 1))
