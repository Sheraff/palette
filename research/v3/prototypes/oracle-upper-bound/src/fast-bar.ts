// PROVENANCE: copied from Arm B worktree .worktrees/b-tree-first (branch proto3/b-tree-first, commit 8bd84622)
// source: research/v3/prototypes/b-tree-first/src/fast-bar.ts — verbatim unless an "O-EDIT" comment says otherwise.
/**
 * The contract's regional same-colour bar, computed from OKLab values already in hand.
 *
 * Semantically identical to `src/contract/color.ts`'s `sameColorBar(first, second)`: each colour's
 * region is its OKLab lightness band (`REGION_LIGHTNESS_BOUNDARY`) × chroma band
 * (`REGION_CHROMA_BOUNDARY`), and a pair's bar is the **larger** of the two regions' bars. This
 * exists because the contract's function takes `PaletteColor`s and re-derives OKLab (and hex) per
 * call — 85% of a 1280² run's CPU was spent there (measured, `measurements/cost.md`). No number is
 * introduced: the four bar values and the two boundaries are imported from the contract.
 */

import { REGION_CHROMA_BOUNDARY, REGION_LIGHTNESS_BOUNDARY, SAME_COLOR_BAR_BY_REGION } from "../../../src/contract/constants.ts"
import type { OkLab } from "../../../src/contract/types.ts"

const DARK_NEUTRAL = SAME_COLOR_BAR_BY_REGION["dark-neutral"]
const DARK_SATURATED = SAME_COLOR_BAR_BY_REGION["dark-saturated"]
const LIGHT_NEUTRAL = SAME_COLOR_BAR_BY_REGION["light-neutral"]
const LIGHT_SATURATED = SAME_COLOR_BAR_BY_REGION["light-saturated"]

/** The region's bar for one OKLab colour. */
export function regionBarOfLab(lab: OkLab): number {
	const light = lab[0] >= REGION_LIGHTNESS_BOUNDARY
	const saturated = Math.hypot(lab[1], lab[2]) >= REGION_CHROMA_BOUNDARY
	return light ? (saturated ? LIGHT_SATURATED : LIGHT_NEUTRAL) : saturated ? DARK_SATURATED : DARK_NEUTRAL
}

/** `sameColorBar` for a pair, from their OKLab values. */
export function barBetweenLabs(first: OkLab, second: OkLab): number {
	return Math.max(regionBarOfLab(first), regionBarOfLab(second))
}

export function labDistance(first: OkLab, second: OkLab): number {
	return Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2])
}
