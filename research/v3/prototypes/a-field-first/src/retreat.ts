/**
 * Arm A — the no-field retreat, by geometry (pre-registration 2 in STATE.md).
 *
 * When the robust fit explains no field and no component is accepted, P5 publishes the
 * highest field-mass triple — mass — which on the beige-face cover is the face. Here the ground
 * is chosen among the fit's *rejected structure*: the extensive-but-unaccepted component attempts
 * and the large unexplained regions the mark reader found. Rule RG (bars held, written before the
 * run):
 *
 *   1. drop every support thinner than `RETREAT_THICKNESS_MIN` × short side (hairlines, thin frames);
 *   2. if any remaining support covers ≥ `RETREAT_REACH_MIN` of the image border, take the one
 *      with the greatest border reach (a ground touches the frame; a face does not);
 *   3. otherwise (a frame stands between everything and the border) take the largest area.
 *
 * Returns the chosen support's colour as an exact triple of the *full-resolution* inventory,
 * or null (caller falls back to P5's mass retreat). Everything here is thresholded-support
 * geometry, recorded as such.
 */

import type { Inventory } from "./types.ts"
import type { OkLab } from "../../../src/contract/types.ts"
import { POOLED_SAME_COLOR_BAR } from "../../../src/contract/constants.ts"
import { snapToArtwork } from "./snap.ts"
import { supportGeometry } from "./geometry.ts"
import type { SupportGeometry } from "./geometry.ts"
import { unpackRgb, packRgb } from "./decode.ts"

/** [HELD] pre-registration 2 — thinner supports are frames/hairlines, never a ground. */
export const RETREAT_THICKNESS_MIN = 0.03
/** [HELD] pre-registration 2 — the border share that says "this touches the frame". */
export const RETREAT_REACH_MIN = 0.10

export type RetreatCandidate = Readonly<{
	source: "attempt" | "region"
	support: Uint8Array
	lab: OkLab
	/** exact packed triple in the discovery raster, if the source had one */
	packed: number | null
}>

export type RetreatChoice = Readonly<{
	index: number
	rule: "reach" | "area"
	geometry: SupportGeometry
	lab: OkLab
	rgb: [number, number, number]
	offArtwork: boolean
}>

export function retreatByGeometry(
	candidates: readonly RetreatCandidate[],
	width: number,
	height: number,
	inventory: Inventory,
): { choice: RetreatChoice | null; geometries: SupportGeometry[] } {
	const geometries = candidates.map((c) => supportGeometry(c.support, width, height))
	let index = -1
	let rule: "reach" | "area" = "reach"
	for (let i = 0; i < candidates.length; i++) {
		const g = geometries[i]
		if (g.thickness < RETREAT_THICKNESS_MIN) continue
		if (g.reach < RETREAT_REACH_MIN) continue
		if (index < 0 || g.reach > geometries[index].reach) index = i
	}
	if (index < 0) {
		rule = "area"
		for (let i = 0; i < candidates.length; i++) {
			const g = geometries[i]
			if (g.thickness < RETREAT_THICKNESS_MIN) continue
			if (index < 0 || g.areaFraction > geometries[index].areaFraction) index = i
		}
	}
	if (index < 0) return { choice: null, geometries }
	const c = candidates[index]
	if (c.packed !== null && inventory.has(c.packed)) {
		const rgb = unpackRgb(c.packed)
		return { choice: { index, rule, geometry: geometries[index], lab: c.lab, rgb, offArtwork: false }, geometries }
	}
	const snap = snapToArtwork(c.lab, inventory, POOLED_SAME_COLOR_BAR)
	return {
		choice: { index, rule, geometry: geometries[index], lab: snap.lab, rgb: snap.rgb, offArtwork: snap.offArtwork },
		geometries,
	}
}

export { packRgb }
