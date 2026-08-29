/**
 * **The canvas by majority descent** (proposal §2.7, with two B-EDITs recorded in `arm-constants.ts`).
 *
 * From the L root, descend into a child while that single child holds more than half of its parent's
 * shape area, the child is at least `CANVAS_MIN_AREA_FRACTION` of the image, and the child's bounding
 * box touches no image edge (it is genuinely *inside* — a picture inside a frame). Where descent
 * stops is the canvas: the shape whose own pixels are the ambient ground everything else sits on.
 *
 * Runs on the raw L tree, not on the retained set: nesting is a fact about the picture whether or
 * not a shape cleared the bar. The descent records every step and whether the majority test at that
 * step sat within ±2% of the cut (the cliff measurement the build review asked for).
 */

import { CANVAS_DESCENT_REQUIRES_ENCLOSURE, CANVAS_MAJORITY_FRACTION, CANVAS_MIN_AREA_FRACTION } from "./arm-constants.ts"
import { childrenOf, type Children } from "./pipeline.ts"
import type { Retention } from "./retention.ts"
import type { ShapeTree } from "./tree.ts"

export type DescentStep = Readonly<{ from: number; to: number; childShare: number; enclosed: boolean }>

export type Canvas = Readonly<{
	node: number
	steps: readonly DescentStep[]
	/** The largest child's share at the stopping node — how close the *stop* was to the cut. */
	stoppedAtShare: number
	/** Whether the area floor, not the majority test, is what stopped descent. */
	floorBound: boolean
	/** Whether the enclosure rule, not the majority test, is what stopped descent. */
	enclosureBound: boolean
	/** F3: whether descent stopped because the current node's retained patch is already a ground (own pixels ≥ CANVAS_MIN_AREA_FRACTION). */
	groundBound: boolean
	children: Children
}>

/** Nearness to the cut that counts as "on the cliff" in the diagnostics. `[UNCALIBRATED]` — a reporting window, decides nothing. */
export const CLIFF_REPORT_WINDOW = 0.02

export function findCanvas(tree: ShapeTree, retention?: Retention): Canvas {
	const children = childrenOf(tree)
	const total = tree.width * tree.height
	const steps: DescentStep[] = []
	let node = tree.rootId
	let stoppedAtShare = 0
	let floorBound = false
	let enclosureBound = false
	let groundBound = false
	// F3 (B-EDIT, pre-registered in STATE.md): the own pixels of the current node's *retained patch*.
	// The raw root owns only the border-level band (measured 0.2–1.5% of pixels), so "is this already
	// a ground" is asked of the retained node the pixel belongs to — a frame is a thin ring of own
	// pixels, a ground is not. Descent continues only while that patch is below the field size.
	let patchOwn: Int32Array | null = null
	if (retention) {
		patchOwn = new Int32Array(tree.nodeCount)
		for (let pixel = 0; pixel < tree.nodeOfPixel.length; pixel += 1) patchOwn[retention.retainedAncestor[tree.nodeOfPixel[pixel]]] += 1
	}
	while (true) {
		if (patchOwn !== null && patchOwn[retention!.retainedAncestor[node]] / total >= CANVAS_MIN_AREA_FRACTION) {
			groundBound = true
			break
		}
		let best = -1
		for (let index = children.offsets[node]; index < children.offsets[node + 1]; index += 1) {
			const child = children.ids[index]
			if (best === -1 || tree.nodeSubtreeArea[child] > tree.nodeSubtreeArea[best]) best = child
		}
		if (best === -1) break
		const share = tree.nodeSubtreeArea[best] / tree.nodeSubtreeArea[node]
		stoppedAtShare = share
		if (!(share > CANVAS_MAJORITY_FRACTION)) break
		if (tree.nodeSubtreeArea[best] / total < CANVAS_MIN_AREA_FRACTION) {
			floorBound = true
			break
		}
		const enclosed =
			tree.nodeMinX[best] > 0 &&
			tree.nodeMinY[best] > 0 &&
			tree.nodeMaxX[best] < tree.width - 1 &&
			tree.nodeMaxY[best] < tree.height - 1
		if (CANVAS_DESCENT_REQUIRES_ENCLOSURE && !enclosed) {
			enclosureBound = true
			break
		}
		steps.push({ from: node, to: best, childShare: share, enclosed })
		node = best
	}
	return { node, steps, stoppedAtShare, floorBound, enclosureBound, groundBound, children }
}
