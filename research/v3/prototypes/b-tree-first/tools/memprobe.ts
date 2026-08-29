import { appendFileSync, readFileSync, existsSync } from "node:fs"
import { resolve } from "node:path"
import sharp from "sharp"
import { paletteOf } from "../src/candidate.ts"
const out = "/tmp/claude-501/memprobe.log"
const done = new Set(existsSync(out) ? readFileSync(out, "utf8").split("\n").filter(Boolean).map((l) => l.split("\t")[0]) : [])
for (const l of readFileSync("/tmp/claude-501/harness-covers.txt", "utf8").split("\n").filter(Boolean)) {
	if (done.has(l)) continue
	const t = performance.now()
	const meta = await sharp(resolve("/Users/Flo/GitHub/palette", l)).metadata()
	let err = ""
	try { await paletteOf(resolve("/Users/Flo/GitHub/palette", l)) } catch (e) { err = (e as Error).message.slice(0, 80) }
	if (global.gc) global.gc()
	const m = process.memoryUsage()
	appendFileSync(out, `${l}\t${meta.width}x${meta.height}\t${Math.round(performance.now() - t)}ms\trss${(m.rss / 1e6).toFixed(0)}\theap${(m.heapUsed / 1e6).toFixed(0)}\t${err}\n`)
}
