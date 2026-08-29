import { resolve } from "node:path"
import { analyzeImage } from "./candidate.ts"
const abs = resolve(import.meta.dirname, "../../../..", process.argv[2])
const a: any = await analyzeImage(abs)
const p = a.palette
console.log("palette", p.roles.background.hex, p.roles.surface.hex, p.roles.foreground.hex, p.roles.accent.hex, "state", a.figure.state, "feasibleFg", a.figure.feasibleForegrounds, "escape", p.escape)
console.log("marks", a.marks.marks.length, "regions", a.marks.marks.filter((m: any) => m.kind === "region").length, "families", a.figure.families.length)
for (const f of a.figure.families.slice(0, 12)) console.log(` fam ${f.id} ${f.color.hex} mass=${f.massFraction.toFixed(4)} span=${f.span.toFixed(3)} ink=${f.ink.erosionMortality.toFixed(2)} adj=${f.ink.groundAdjacency.toFixed(2)} inkLike=${f.inkLike} text=${f.text.rows}r/${f.text.components}c/${f.text.areaFraction.toFixed(3)} elig=${f.eligible} off=${f.offArtwork} members=${f.members.length}`)
console.log("refusals", JSON.stringify(a.figure.refusals))
console.log("retreat", JSON.stringify(a.retreat).slice(0, 300))
