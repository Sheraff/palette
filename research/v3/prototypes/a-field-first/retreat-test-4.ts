// Arm A — pre-registration 6 runner: Arm B's canvas colour vs the remainder read, on the given sets.
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { analyzeImage, DISCOVERY_MAX_EDGE } from "./candidate.ts"
import { treeGround } from "./src/tree-ground.ts"
import { decodeAndInventory } from "./src/decode.ts"
const REPO_ROOT = resolve(import.meta.dirname, "../../../..")
const hex = (rgb: readonly number[]) => "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("")
for (const setFile of process.argv.slice(2)) {
	const paths = (await readFile(resolve(setFile), "utf8")).split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
	for (const rel of paths) {
		try {
			const abs = resolve(REPO_ROOT, rel)
			const a: any = await analyzeImage(abs)
			const { inventory } = await decodeAndInventory(abs)
			const g = await treeGround(abs, DISCOVERY_MAX_EDGE, inventory)
			console.log(JSON.stringify({ set: setFile.split("/").pop(), image: rel, retreat: a.retreat.fired, remainderGround: a.palette.roles.background.hex, treeGround: hex(g.rgb), changed: a.palette.roles.background.hex !== hex(g.rgb), steps: g.steps, canvasShare: +g.canvasPixelShare.toFixed(3), groundBound: g.groundBound, offArtwork: g.offArtwork }))
		} catch (e) { console.log(JSON.stringify({ image: rel, error: String(e).slice(0, 160) })) }
	}
}
