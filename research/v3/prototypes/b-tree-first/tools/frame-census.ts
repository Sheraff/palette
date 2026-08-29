/**
 * Frame census (a census before a mechanism). A **frame**, in this tree, is: the root's retained
 * patch (the pixels at the border level, plus everything within a bar of it up the chain) is a thin
 * ring — it touches all four image edges and owns < FIELD_AREA_FRACTION of the image — and the
 * root's largest child holds a majority of the image and is enclosed (its bbox touches no edge).
 * Reported per cover with the raw numbers so the definition can be re-cut without re-running.
 *     node --experimental-strip-types tools/frame-census.ts --set <set> --out <jsonl>
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs"
import { isAbsolute, resolve } from "node:path"
import { DISCOVERY_MAX_EDGE } from "../src/arm-constants.ts"
import { findCanvas } from "../src/canvas.ts"
import { FIELD_AREA_FRACTION } from "../src/constants.ts"
import { buildLaneTrees } from "../src/lanes.ts"
import { decodeImage } from "../src/pipeline.ts"
import { retainByPersistence } from "../src/retention.ts"

const REPO = resolve(import.meta.dirname, "../../../../..")
const args = process.argv.slice(2)
const setPath = args[args.indexOf("--set") + 1]
const outPath = resolve(args[args.indexOf("--out") + 1])
const lines = readFileSync(resolve(setPath), "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
const done = new Set(existsSync(outPath) ? readFileSync(outPath, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l).imagePath) : [])
for (const line of lines) {
	if (done.has(line)) continue
	try {
		const image = await decodeImage(isAbsolute(line) ? line : resolve(REPO, line), DISCOVERY_MAX_EDGE)
		const tree = buildLaneTrees(image)[0].tree
		const retention = retainByPersistence(image, tree)
		const total = tree.width * tree.height
		const rootPatch = retention.retainedAncestor[tree.rootId]
		// Own pixels of the root's retained patch and which edges it touches.
		let own = 0
		let top = false, bottom = false, left = false, right = false
		for (let y = 0; y < tree.height; y += 1) for (let x = 0; x < tree.width; x += 1) {
			const pixel = y * tree.width + x
			if (retention.retainedAncestor[tree.nodeOfPixel[pixel]] !== rootPatch) continue
			own += 1
			if (y === 0) top = true
			if (y === tree.height - 1) bottom = true
			if (x === 0) left = true
			if (x === tree.width - 1) right = true
		}
		const canvas = findCanvas(tree, retention)
		const children = canvas.children
		let best = -1
		for (let i = children.offsets[0]; i < children.offsets[1]; i += 1) if (best === -1 || tree.nodeSubtreeArea[children.ids[i]] > tree.nodeSubtreeArea[best]) best = children.ids[i]
		const childShare = best === -1 ? 0 : tree.nodeSubtreeArea[best] / total
		const enclosed = best !== -1 && tree.nodeMinX[best] > 0 && tree.nodeMinY[best] > 0 && tree.nodeMaxX[best] < tree.width - 1 && tree.nodeMaxY[best] < tree.height - 1
		const ring = top && bottom && left && right && own / total < FIELD_AREA_FRACTION
		const row = { imagePath: line, rootPatchOwn: own / total, ringTouchesAllEdges: top && bottom && left && right, childShare, childEnclosed: enclosed, frameShape: ring && childShare > 0.5 && enclosed, canvasSteps: canvas.steps.length, groundBound: canvas.groundBound, enclosureBound: canvas.enclosureBound }
		appendFileSync(outPath, JSON.stringify(row) + "\n")
	} catch (error) {
		appendFileSync(outPath, JSON.stringify({ imagePath: line, error: (error as Error).message }) + "\n")
	}
	process.stderr.write(".")
}
