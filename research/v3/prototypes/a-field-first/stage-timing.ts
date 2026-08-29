// Arm A — stage timing: decode / fitField / fitFieldComponents / readMarks on one image. Diagnostic only.
import { resolve } from "node:path"
import { decodeAndInventory } from "./src/decode.ts"
import { fitField, fitFieldComponents } from "./src/fieldfit.ts"
import { readMarks } from "./src/marks.ts"
const abs = resolve(import.meta.dirname, "../../../..", process.argv[2])
let t = performance.now(); const lap = (n: string) => { const now = performance.now(); console.log(n.padEnd(20), Math.round(now - t), "ms"); t = now }
const { raster, inventory } = await decodeAndInventory(abs); lap("decode+inventory")
const fit = fitField(raster); lap("fitField")
const reading = fitFieldComponents(raster); lap("fitFieldComponents")
try { readMarks(raster, fit, reading); lap("readMarks") } catch (e) { console.log("readMarks signature?", String(e).slice(0, 120)) }
console.log("size", raster.width, raster.height, "components", reading.components.length, "retreat", reading.retreat)
