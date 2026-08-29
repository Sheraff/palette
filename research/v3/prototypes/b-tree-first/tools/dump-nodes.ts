/**
 * Node dump in P2's falsifier format, so P2's reachability instrument runs unchanged on this arm:
 * one JSON line per image, `{imagePath, pipeline, width, height, areaFloor, nodes: [{id, parent,
 * areaFraction, depth, repr}]}`. Here a "node" is a **pigment** — the colours this arm can publish.
 *
 *     node --experimental-strip-types tools/dump-nodes.ts --set <set.txt> --out <file.jsonl>
 *
 * `areaFloor` is declared as P2's `MIN_NODE_AREA_FRACTION` (0.0005) **for the control set only**, so
 * the falsifier's control is the same set of exact triples P2's run was judged against and the two
 * reachability numbers are comparable. This arm's own retention has no area floor.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, isAbsolute, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { rgbToHex } from "../../../src/contract/color.ts"
import { paletteWithDiagnostics } from "../src/candidate.ts"
import { MIN_NODE_AREA_FRACTION } from "../src/constants.ts"

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, "../../../../..")
const args = process.argv.slice(2)
const setPath = args[args.indexOf("--set") + 1]
const outPath = args[args.indexOf("--out") + 1]
const lines = readFileSync(resolve(setPath), "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
const out: string[] = []
for (const line of lines) {
	const path = isAbsolute(line) ? line : resolve(REPO, line)
	try {
		const d = await paletteWithDiagnostics(path)
		out.push(
			JSON.stringify({
				imagePath: line,
				pipeline: "b-tree-first",
				width: d.image.width,
				height: d.image.height,
				areaFloor: MIN_NODE_AREA_FRACTION,
				nodes: d.pigments.map((pigment) => ({ id: pigment.id, parent: null, areaFraction: pigment.areaFraction, depth: null, repr: rgbToHex(pigment.repr) })),
			}),
		)
	} catch (error) {
		process.stderr.write(`\n${line}: ${(error as Error).message}\n`)
	}
	process.stderr.write(".")
}
mkdirSync(dirname(resolve(outPath)), { recursive: true })
writeFileSync(resolve(outPath), out.join("\n") + "\n")
console.log(`\n${out.length} lines → ${outPath}`)
