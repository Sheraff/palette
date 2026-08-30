/** Run the oracle-assisted candidate on one masked cover and print palette, masks used and the why. */
import { paletteWithDiagnostics } from "../src/candidate.ts"
import { groupOf } from "../src/concepts.ts"

import { imagePathOf } from "../src/paths.ts"
const relative = process.argv[2] ?? "00/ab67616d00001e020000269ead63cf2376a6b67d.jpg"
const path = imagePathOf(relative)
const d = await paletteWithDiagnostics(path, relative.split("/").pop())
const r = d.palette.roles
console.log(JSON.stringify({
	image: `${d.image.width}x${d.image.height}`,
	path,
	roles: { bg: r.background.hex, sf: r.surface.hex, fg: r.foreground.hex, ac: r.accent.hex },
	gradient: d.palette.gradient ? d.palette.gradient.stops.map((s) => `${s.color.hex}@${s.position.toFixed(2)}`) : null,
	collapse: d.palette.collapse,
	violations: d.violations.map((v) => v.code),
	residual: { fraction: Number(d.regions.residualFraction.toFixed(4)), relaxation: d.regions.diagnostics.residualRelaxation, textMasksFired: d.regions.diagnostics.textMasksFired },
	regions: { used: d.regions.diagnostics.regionsUsed, dropped: d.regions.diagnostics.regionsDropped, areaByGroup: d.regions.diagnostics.areaByGroup, labels: d.regions.diagnostics.labelsByGroup },
	pigments: d.regions.pigments.map((p) => `${p.id}:${p.group}:${p.repr.map((v) => v.toString(16).padStart(2, "0")).join("")}:${p.areaFraction.toFixed(4)}`),
	field: { form: d.field.form, forms: d.field.forms, ...d.field.diagnostics },
	seating: d.seating.diagnostics,
	why: d.why,
			foregroundSource: d.foregroundSource,
	masks: d.cover.regions.slice(0, 12).map((m) => `${m.concept}/${m.label}/${groupOf(m.concept, m.label)}@${m.areaFraction.toFixed(4)}`),
	timings: Object.fromEntries(Object.entries(d.timings).map(([k, v]) => [k, Math.round(v)])),
}, null, 1))
