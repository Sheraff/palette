/**
 * Arm A — pre-registration 6: the no-field ground from Arm B's nesting structure. Tree of shapes on
 * the discovery decode, persistence-at-the-bar retention, majority descent (F3 fix) → the canvas
 * node; its colour is the representative of the pixels whose retained ancestor is the canvas's
 * retained node, looked up in the full-resolution inventory (else snapped). Provenance: `tree-b/`.
 */
import { POOLED_SAME_COLOR_BAR } from "../../../src/contract/constants.ts"
import { rgbToOkLab } from "../../../src/contract/color.ts"
import type { OkLab, Rgb8 } from "../../../src/contract/types.ts"
import { decodeImage, cloudFromCounts, representativeColor } from "./tree-b/pipeline.ts"
import { buildLaneTrees } from "./tree-b/lanes.ts"
import { retainByPersistence } from "./tree-b/retention.ts"
import { findCanvas } from "./tree-b/canvas.ts"
import { snapToArtwork } from "./snap.ts"
import { packRgb } from "./decode.ts"
import type { Inventory } from "./types.ts"

export type TreeGround = Readonly<{
	rgb: Rgb8
	lab: OkLab
	offArtwork: boolean
	steps: number
	stoppedAtShare: number
	groundBound: boolean
	canvasPixelShare: number
}>

export async function treeGround(imagePath: string, maxEdge: number, inventory: Inventory): Promise<TreeGround> {
	const image = await decodeImage(imagePath, maxEdge)
	const lanes = buildLaneTrees(image)
	const tree = lanes[0].tree
	const retention = retainByPersistence(image, tree)
	const canvas = findCanvas(tree, retention)
	const target = retention.retainedAncestor[canvas.node]
	const counts = new Map<number, number>()
	let share = 0
	for (let pixel = 0; pixel < tree.nodeOfPixel.length; pixel++) {
		if (retention.retainedAncestor[tree.nodeOfPixel[pixel]] !== target) continue
		share++
		counts.set(image.packed[pixel], (counts.get(image.packed[pixel]) ?? 0) + 1)
	}
	const rgb = representativeColor(cloudFromCounts(counts))
	const lab = rgbToOkLab(rgb)
	if (inventory.has(packRgb(rgb))) return { rgb, lab, offArtwork: false, steps: canvas.steps.length, stoppedAtShare: canvas.stoppedAtShare, groundBound: canvas.groundBound, canvasPixelShare: share / tree.nodeOfPixel.length }
	const snap = snapToArtwork(lab, inventory, POOLED_SAME_COLOR_BAR)
	return { rgb: snap.rgb, lab: snap.lab, offArtwork: snap.offArtwork, steps: canvas.steps.length, stoppedAtShare: canvas.stoppedAtShare, groundBound: canvas.groundBound, canvasPixelShare: share / tree.nodeOfPixel.length }
}
