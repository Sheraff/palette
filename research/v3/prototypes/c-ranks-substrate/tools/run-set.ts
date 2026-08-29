/**
 * Diagnostic runner: every cover of a set file through `extractPalette`, one JSONL row per cover
 * with the palette and the intermediates. Sequential and deterministic. Not the devloop (use
 * `src/devloop/run.ts` for cached, fingerprinted runs); this is for reading the decision chain.
 *
 *   node --experimental-strip-types tools/run-set.ts <set.txt> <out.jsonl>
 */
import { readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { extractPalette } from "../src/candidate.ts"

const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..", "..", "..", "..")
const [setPath, outPath] = process.argv.slice(2)
const lines = (await readFile(setPath, "utf8")).split("\n").map((l) => l.trim()).filter((l) => l.length > 0 && !l.startsWith("#"))
const rows: string[] = []
let ok = 0
let valid = 0
for (const line of lines) {
	const imagePath = path.isAbsolute(line) ? line : path.join(REPO_ROOT, line)
	const started = Date.now()
	try {
		const { palette, intermediates } = await extractPalette(imagePath)
		ok += 1
		if (intermediates.valid) valid += 1
		rows.push(JSON.stringify({ imagePath: path.relative(REPO_ROOT, imagePath), palette, intermediates, wallMs: Date.now() - started }))
	} catch (error) {
		rows.push(JSON.stringify({ imagePath: path.relative(REPO_ROOT, imagePath), error: String(error), wallMs: Date.now() - started }))
	}
}
await writeFile(outPath, `${rows.join("\n")}\n`)
console.log(`${lines.length} covers · ${ok} ok · ${valid} contract-valid → ${outPath}`)
