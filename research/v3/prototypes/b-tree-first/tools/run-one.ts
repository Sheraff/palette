/** Run the candidate on one image and print the palette, timings and decision diagnostics. */
import { resolve } from "node:path"
import { paletteWithDiagnostics } from "../src/candidate.ts"

const path = resolve(process.argv[2] ?? "00/ab67616d00001e02000001335fe604d859a69094.jpg")
const d = await paletteWithDiagnostics(path)
const r = d.palette.roles
console.log(JSON.stringify({
	image: `${d.image.width}x${d.image.height}`,
	roles: { bg: r.background.hex, sf: r.surface.hex, fg: r.foreground.hex, ac: r.accent.hex },
	gradient: d.palette.gradient ? d.palette.gradient.stops.map((s) => `${s.color.hex}@${s.position.toFixed(2)}`) : null,
	collapse: d.palette.collapse,
	violations: d.violations.map((v) => v.code),
	trees: d.lanes.map((l) => `${l.lane}:${l.tree.nodeCount}n/${l.buildMs.toFixed(0)}ms`),
	retained: d.retentions.map((x) => x.retained.length),
	patches: d.partition.patches.length,
	pigments: d.pigments.length,
	canvas: { node: d.canvas.node, steps: d.canvas.steps.length, stoppedAt: d.canvas.stoppedAtShare.toFixed(3), floor: d.canvas.floorBound, enclosure: d.canvas.enclosureBound },
	field: { form: d.field.form, forms: d.field.forms, ...d.field.diagnostics },
	seating: d.seating.diagnostics,
	guide: d.guideStop ? { inserted: d.guideStop.inserted !== null } : null,
	timings: Object.fromEntries(Object.entries(d.timings).map(([k, v]) => [k, Math.round(v)])),
}, null, 1))
