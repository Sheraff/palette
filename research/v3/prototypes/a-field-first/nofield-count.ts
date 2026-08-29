// Arm A — size the no-field class: on which covers does the declared retreat fire (ground = the remainder read)?
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { analyzeImage } from "./candidate.ts"
const REPO_ROOT = resolve(import.meta.dirname, "../../../..")
for (const setFile of process.argv.slice(2)) {
	const paths = (await readFile(resolve(setFile), "utf8")).split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
	let fired = 0, noField = 0
	const list: string[] = []
	for (const rel of paths) {
		try { const a: any = await analyzeImage(resolve(REPO_ROOT, rel)); if (a.diagnostics.noField) noField++; if (a.retreat.fired) { fired++; list.push(rel) } } catch {}
	}
	console.log(JSON.stringify({ set: setFile, covers: paths.length, noFieldTrigger: noField, retreatFired: fired, retreatCovers: list }))
}
