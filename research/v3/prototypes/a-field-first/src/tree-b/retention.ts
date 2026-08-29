/**
 * **Retention by persistence at the bar** — the proposal's §2.3, replacing P2's `selectStableNodes`
 * (MSER growth + an area floor of 0.0005, which is a mass floor sitting an order of magnitude above
 * the 8.89e-5 median endorsed share).
 *
 * A node is retained when its contrast to its **nearest retained ancestor** reaches the contract's
 * same-colour bar for that pair of colours. Contrast is measured along the lane the tree was built
 * on: a shape of the L tree differs from its parent shape in L by exactly the level difference (in
 * `L_LEVEL_STEP` units); the a and b trees likewise along their axis. That difference is a lower
 * bound on the OKLab distance between the two shapes' colours, and it is an **integer** the ±1-LSB
 * dither can move by at most one level — which is the robustness claim (§4.1).
 *
 * **Why the nearest retained ancestor and not the parent** (B-EDIT, recorded): the tree of shapes
 * names one glyph once per quantised level between where it separates from the field and where it
 * is fully dark; every node in that chain differs from its parent by one level, so a parent-only rule
 * would retain almost nothing. Accumulating contrast to the last retained node keeps one node per
 * bar of contrast along a chain instead. The intermediate ring nodes that survive (edge blends) have
 * no interior pixel of their own and are caught by P2's interior test (`roles/eligibility.ts`) at the
 * patch level — the build review is right that persistence alone does not subsume that test.
 *
 * Which bar: `sameColorBar(a, b)` needs two colours. The pair used is the mean own-pixel colour of
 * the ancestor and of the node — computed once per node in one pass over the pixels, never published,
 * used only to choose the regional bar. No area term anywhere.
 */

import { L_LEVEL_STEP } from "./constants.ts"
import { barBetweenLabs } from "./fast-bar.ts"
import type { DecodedImage } from "./pipeline.ts"
import type { ShapeTree } from "./tree.ts"

export type Retention = Readonly<{
	/** Retained tree node ids, ascending (root always first). */
	retained: number[]
	/** For every tree node, its nearest retained ancestor-or-self. */
	retainedAncestor: Int32Array
	/** Persistence of each retained node in **bar units** (contrast to its retained ancestor ÷ the pair's bar). Root: +∞. */
	persistenceBars: Float64Array
	/** Per tree node: mean OKLab of its own pixels (fallback: parent's), for bar-region lookup only. */
	ownMeanLab: Float64Array
}>

/** Mean OKLab of every node's own pixels; nodes with no own pixels inherit their parent's mean. */
function ownMeans(image: DecodedImage, tree: ShapeTree): Float64Array {
	const sums = new Float64Array(tree.nodeCount * 3)
	const counts = new Int32Array(tree.nodeCount)
	for (let pixel = 0; pixel < image.packed.length; pixel += 1) {
		const node = tree.nodeOfPixel[pixel]
		sums[node * 3] += image.lab[pixel * 3]
		sums[node * 3 + 1] += image.lab[pixel * 3 + 1]
		sums[node * 3 + 2] += image.lab[pixel * 3 + 2]
		counts[node] += 1
	}
	const means = new Float64Array(tree.nodeCount * 3)
	// Ids follow the flood order, so a parent is always processed before its child.
	for (let node = 0; node < tree.nodeCount; node += 1) {
		if (counts[node] > 0) {
			means[node * 3] = sums[node * 3] / counts[node]
			means[node * 3 + 1] = sums[node * 3 + 1] / counts[node]
			means[node * 3 + 2] = sums[node * 3 + 2] / counts[node]
		} else {
			const parent = tree.nodeParent[node]
			means[node * 3] = means[parent * 3]
			means[node * 3 + 1] = means[parent * 3 + 1]
			means[node * 3 + 2] = means[parent * 3 + 2]
		}
	}
	return means
}

function barBetween(means: Float64Array, first: number, second: number): number {
	return barBetweenLabs(
		[means[first * 3], means[first * 3 + 1], means[first * 3 + 2]],
		[means[second * 3], means[second * 3 + 1], means[second * 3 + 2]],
	)
}

/**
 * Retain nodes whose lane-axis contrast to their nearest retained ancestor reaches the pair's bar.
 * One top-down pass; ids are in flood order so parents precede children.
 */
export function retainByPersistence(image: DecodedImage, tree: ShapeTree): Retention {
	const means = ownMeans(image, tree)
	const retainedAncestor = new Int32Array(tree.nodeCount)
	const persistenceBars = new Float64Array(tree.nodeCount)
	const retained: number[] = [tree.rootId]
	retainedAncestor[tree.rootId] = tree.rootId
	// The root has no ancestor to contrast against: its persistence is 0, not ∞, so that a patch whose
	// chroma-lane node is the lane root (no chroma contrast at all) does not inherit an infinite
	// persistence through the max over lanes.
	persistenceBars[tree.rootId] = 0

	for (let node = 0; node < tree.nodeCount; node += 1) {
		if (node === tree.rootId) continue
		if (tree.nodeSubtreeArea[node] === 0) {
			retainedAncestor[node] = retainedAncestor[tree.nodeParent[node]]
			continue
		}
		const ancestor = retainedAncestor[tree.nodeParent[node]]
		const contrast = Math.abs(tree.nodeLevel[node] - tree.nodeLevel[ancestor]) * L_LEVEL_STEP
		const bar = barBetween(means, ancestor, node)
		const bars = contrast / bar
		if (bars >= 1) {
			retainedAncestor[node] = node
			persistenceBars[node] = bars
			retained.push(node)
		} else {
			retainedAncestor[node] = ancestor
		}
	}
	return { retained, retainedAncestor, persistenceBars, ownMeanLab: means }
}
