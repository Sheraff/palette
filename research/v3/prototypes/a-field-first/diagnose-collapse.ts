import { resolve } from "node:path"
import { colorDistance } from "../../src/contract/color.ts"
import { readFileSync } from "node:fs"
import { analyzeImage } from "./candidate.ts"
const REPO_ROOT = resolve(import.meta.dirname, "../../../..")
const rows = readFileSync(process.argv[2], "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((r: any) => (process.env.ROLE === "accent" ? r.accentCollapsed : r.surfaceCollapsed) && r.spare && r.spare.some((s: any) => s.mass >= 0.01)).slice(0, Number(process.argv[3] ?? 10))
for (const r of rows) {
	const a: any = await analyzeImage(resolve(REPO_ROOT, r.image))
	const p = a.palette
	console.log(r.image.slice(-24), "bg", p.roles.background.hex, "sf", p.roles.surface.hex, "fg", p.roles.foreground.hex, "state", a.figure.state, "gradientDecided", a.diagnostics.gradient, "eligible", a.figure.families.filter((f: any) => f.eligible).length)
	for (const [st, t] of Object.entries(a.figure.trace)) console.log("   ", st, JSON.stringify(t))
	const fg = a.figure.foreground
	for (const f of a.figure.families.filter((f: any) => f.eligible && f.id !== fg?.id)) console.log("      fam", f.color.hex, "mass", f.massFraction.toFixed(3), "vsFg", fg ? colorDistance(f.color, fg.color).toFixed(4) : "-", "spare?", r.spare.some((s: any) => s.hex === f.color.hex))
}
