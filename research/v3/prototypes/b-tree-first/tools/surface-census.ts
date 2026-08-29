/** Per cover: form, and the top canvas pigments' area shares — the extensive-threshold collateral census. */
import { appendFileSync, existsSync, readFileSync } from "node:fs"
import { isAbsolute, resolve } from "node:path"
import { rgbToHex } from "../../../src/contract/color.ts"
import { paletteWithDiagnostics } from "../src/candidate.ts"
const REPO = resolve(import.meta.dirname, "../../../../..")
const args = process.argv.slice(2)
const setPath = args[args.indexOf("--set") + 1]
const outPath = resolve(args[args.indexOf("--out") + 1])
const lines = readFileSync(resolve(setPath), "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
const done = new Set(existsSync(outPath) ? readFileSync(outPath, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l).imagePath) : [])
for (const line of lines) {
	if (done.has(line)) continue
	try {
		const d = await paletteWithDiagnostics(isAbsolute(line) ? line : resolve(REPO, line))
		const canvasPigments = d.pigments.filter((p) => p.canvasFraction > 0.5).sort((a, b) => b.areaFraction - a.areaFraction).slice(0, 4)
		appendFileSync(outPath, JSON.stringify({ imagePath: line, form: d.field.form, surfaceCollapsed: d.palette.collapse.surfaceCollapsed, explained: d.field.diagnostics.explainedFraction, canvasTop: canvasPigments.map((p) => ({ hex: rgbToHex(p.repr), area: p.areaFraction, figure: p.figureFraction })) }) + "\n")
	} catch (error) {
		appendFileSync(outPath, JSON.stringify({ imagePath: line, error: (error as Error).message }) + "\n")
	}
	process.stderr.write(".")
}
