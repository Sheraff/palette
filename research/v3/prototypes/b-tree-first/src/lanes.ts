/**
 * Three trees of shapes — L, a, b — built on the quantised lanes P2 defined (`lanes/channels.ts`,
 * kept verbatim). This file only orchestrates: quantise once, build one tree per lane, time it.
 */

import type { DecodedImage } from "./pipeline.ts"
import { quantiseLanes, type LaneChannel } from "./lanes/channels.ts"
import type { Lane } from "./lanes/constants.ts"
import { buildTreeOfShapes, type ShapeTree } from "./tree.ts"

export type LaneTree = Readonly<{ lane: Lane; channel: LaneChannel; tree: ShapeTree; buildMs: number }>

export function buildLaneTrees(image: DecodedImage): LaneTree[] {
	const channels = quantiseLanes(image)
	return channels.map((channel) => {
		const started = performance.now()
		const tree = buildTreeOfShapes(channel.levels, image.width, image.height, channel.levelCount)
		return { lane: channel.lane, channel, tree, buildMs: performance.now() - started }
	})
}
