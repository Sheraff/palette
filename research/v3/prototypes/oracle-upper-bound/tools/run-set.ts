/**
 * Run the oracle-assisted candidate over the experiment set, one cover at a time, in one process.
 * Writes `measurements/oracle-set.jsonl` (one row per cover: palette, masks used, the two-line why).
 */
import fs from "node:fs"
import { resolve } from "node:path"
import { paletteWithDiagnostics } from "../src/candidate.ts"
import { groupOf } from "../src/concepts.ts"
import { passesCut } from "../src/masks.ts"
import { imagePathOf, V3_ROOT } from "../src/paths.ts"

const MEASUREMENTS = resolve(V3_ROOT, "prototypes/oracle-upper-bound/measurements")
const set = JSON.parse(fs.readFileSync(resolve(MEASUREMENTS, "experiment-set.json"), "utf8")) as { covers: { imageId: string; stem: string; imagePath: string; klass: string; size: string }[] }
const out: string[] = []
for (const cover of set.covers) {
	const started = performance.now()
	try {
		const d = await paletteWithDiagnostics(imagePathOf(cover.imagePath), cover.imageId)
		const r = d.palette.roles
		const masks = d.cover.regions
			.filter((region) => passesCut(region, d.cover.cut))
			.map((region) => ({ concept: region.concept, label: region.label, group: groupOf(region.concept, region.label), areaFraction: Number(region.areaFraction.toFixed(5)) }))
		out.push(JSON.stringify({
			stem: cover.stem,
			imageId: cover.imageId,
			imagePath: cover.imagePath,
			klass: cover.klass,
			size: cover.size,
			roles: { background: r.background.hex, surface: r.surface.hex, foreground: r.foreground.hex, accent: r.accent.hex },
			gradient: d.palette.gradient ? d.palette.gradient.stops.map((stop) => ({ hex: stop.color.hex, position: stop.position })) : null,
			collapse: d.palette.collapse,
			escape: d.palette.escape,
			violations: d.violations.map((violation) => violation.code),
			residual: { fraction: Number(d.regions.residualFraction.toFixed(4)), relaxation: d.regions.diagnostics.residualRelaxation, textMasksFired: d.regions.diagnostics.textMasksFired },
			field: { form: d.field.form, forms: d.field.forms, explainedFraction: Number(d.field.diagnostics.explainedFraction.toFixed(4)) },
			seating: { feasibleCount: d.seating.diagnostics.feasibleCount, decidedBy: d.seating.diagnostics.decidedBy, relaxations: d.seating.diagnostics.relaxations },
			why: d.why,
			foregroundSource: d.foregroundSource,
			masksUsed: masks.slice(0, 40),
			masksUsedCount: masks.length,
			ms: Math.round(performance.now() - started),
		}))
		console.log(`ok  ${cover.stem} ${cover.klass} ${r.background.hex}/${r.surface.hex}/${r.foreground.hex}/${r.accent.hex} ${d.violations.length === 0 ? "clean" : d.violations.map((v) => v.code).join(",")} ${Math.round(performance.now() - started)}ms`)
	} catch (error) {
		out.push(JSON.stringify({ stem: cover.stem, imageId: cover.imageId, imagePath: cover.imagePath, klass: cover.klass, error: String(error) }))
		console.log(`ERR ${cover.stem} ${String(error).slice(0, 160)}`)
	}
}
fs.writeFileSync(resolve(MEASUREMENTS, "oracle-set.jsonl"), `${out.join("\n")}\n`)
