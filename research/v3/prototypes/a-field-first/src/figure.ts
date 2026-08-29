/**
 * Arm A — the figure stage (milestone 2). Replaces P5's `readOverlay`/`assignment`.
 *
 * Input: the mark regions the mark reader found on the **discovery** raster (bounded resolution),
 * the discovery raster's field membership, and the full-resolution inventory. Output: foreground
 * and accent, chosen as one pair against the published field, plus the relaxation state.
 *
 * 1. **Families.** Mark regions are grouped by leader linkage on `sameColorBar(pair)` — the
 *    contract's own regional ruler, never the pooled bar — in descending mass order. A family's
 *    published colour is its leader's representative, looked up in the full-resolution inventory
 *    (exact triple) or snapped to the nearest full-resolution triple inside the bar.
 * 2. **Eligibility: span OR mass**, never mass alone (`SPAN_MIN`, `MASS_MIN`, both `[HELD]`). Title
 *    text spans; a sticker has mass; a corner logo has neither.
 * 3. **Ink evidence (milestone 3).** P2's text detector on the family's union support: ≥4 pieces
 *    agreeing in stroke width, height and collinearity make a text-shaped row. Erosion mortality is
 *    still computed and reported but no longer orders the foreground (it degenerated to mass at
 *    mark scale, as the reviews predicted; fg instability 31→43% on it).
 * 4. **Election, non-compensatory:** feasible set first (text floor as a minimum over the whole
 *    rendered ramp; accent floor as the contract's conjunction; distinctness by the validator),
 *    then foreground by ink → legibility → mass → chroma, accent by mass → chroma among families
 *    distinct from the foreground. The contract's `validatePalette` is the final arbiter of every
 *    candidate tuple — a tuple it refuses is not in the feasible set.
 * 5. **Relaxation ladder, field first:** as-decided → gradient dropped (surface kept flat) →
 *    surface collapsed → the declared white/black escape at foreground, accent collapsed.
 *
 * User-raised floors: the election takes the resolved floors as input, so a caller raising them
 * re-runs the election over the same enumerated families (a re-pick), never a repair.
 */

import { colorFromRgb, sameColorBar, okLabDistance } from "../../../src/contract/color.ts"
import { ACCENT_FUNCTIONAL_DISTANCE, POOLED_SAME_COLOR_BAR } from "../../../src/contract/constants.ts"
import { validatePalette } from "../../../src/contract/invariants.ts"
import type { ResolvedContrastFloors } from "../../../src/contract/invariants.ts"
import { firstInvisibleAccentOnRamp, minRawContrastOverRamp } from "../../../src/contract/ramp.ts"
import type { GradientStop, OkLab, Palette, PaletteColor } from "../../../src/contract/types.ts"
import { COMPONENT_INK_MORTALITY, inkStatistics } from "./components.ts"
import type { InkStatistics } from "./components.ts"
import { unpackRgb } from "./decode.ts"
import type { MarkReading, MarkRegion } from "./marks.ts"
import { snapToArtwork } from "./snap.ts"
import type { DecodedRaster, FieldFit, Inventory } from "./types.ts"
import { textEvidence } from "./text.ts"
import type { TextEvidence } from "./text.ts"

/** [HELD] — a family whose union bounding box spans this fraction of the image diagonal is eligible. */
export const SPAN_MIN = 0.20
/** [HELD] — a family holding this fraction of the image's pixels is eligible regardless of span. */
export const MASS_MIN = 0.003
/** Milestone 5 switch: a mark family may take the surface seat (flat) before the surface collapses. */
export const SURFACE_FROM_FAMILY = (process.env.A_SURFACE_FROM_FAMILY ?? "on") !== "off"
/** [HELD] milestone 5 — a family must hold this share of the image to be offered the surface seat (a field is large). */
export const SURFACE_FAMILY_MIN_MASS = 0.02
/** Milestone 5 (partition candidate ii): family representative from the population of its members' pixels, not the leader region's. */
export const POPULATION_REPRESENTATIVE = (process.env.A_POPULATION_REPRESENTATIVE ?? "off") === "on" // v0.4.1: measured worse on collapses (accent 19→72 on coverage-set-1); off by default
/** [HELD] — field membership for the ink statistic's ground mask: IRLS weight at or above this. */
const GROUND_WEIGHT = 0.5

export type Family = Readonly<{
	id: number
	color: PaletteColor
	lab: OkLab
	offArtwork: boolean
	massFraction: number
	span: number
	chroma: number
	members: readonly MarkRegion[]
	ink: InkStatistics
	inkLike: boolean
	/** P2's text detector over the family's union support (milestone 3): the foreground's ink evidence. */
	text: TextEvidence
	textLike: boolean
	eligible: boolean
}>

export type RelaxationState = "as-decided" | "flat" | "surface-from-family" | "surface-collapsed" | "escape"

export type FigureChoice = Readonly<{
	state: RelaxationState
	foreground: Family | null
	accent: Family | null
	/** milestone 5: the family seated as surface under "surface-from-family", else null */
	surface: Family | null
	families: readonly Family[]
	feasibleForegrounds: number
	/** validator refusals seen while enumerating, by violation code (diagnostic) */
	refusals: Record<string, number>
	/** per relaxation state: how many eligible families cleared the text floor, and the refusal codes seen (diagnostic) */
	trace: Record<string, { clearedFloor: number; visibleAccents: number; refusals: Record<string, number> }>
}>

export function buildFamilies(
	marks: MarkReading,
	raster: DecodedRaster,
	fit: FieldFit,
	inventory: Inventory,
): Family[] {
	const { width, height } = raster
	const regions = [...marks.marks].sort((a, b) => b.massFraction - a.massFraction)
	const ground = new Uint8Array(width * height)
	for (let i = 0; i < ground.length; i++) if (fit.weights[i] >= GROUND_WEIGHT) ground[i] = 1

	const leaders: { color: PaletteColor; lab: OkLab; offArtwork: boolean; members: MarkRegion[] }[] = []
	for (const region of regions) {
		const packed = region.representative
		let color: PaletteColor
		let lab: OkLab
		let offArtwork = false
		if (inventory.has(packed)) {
			color = colorFromRgb(unpackRgb(packed))
			lab = region.lab
		} else {
			const snap = snapToArtwork(region.lab, inventory, POOLED_SAME_COLOR_BAR) // search radius for the exact-triple lookup, not a per-pair judgement
			color = colorFromRgb(snap.rgb)
			lab = snap.lab
			offArtwork = snap.offArtwork
		}
		const leader = leaders.find((l) => okLabDistance(l.lab, lab) < sameColorBar(l.color, color))
		if (leader) leader.members.push(region)
		else leaders.push({ color, lab, offArtwork, members: [region] })
	}

	const diagonal = Math.hypot(width, height)
	return leaders.map((l, id) => {
		const support = new Uint8Array(width * height)
		let minX = width, minY = height, maxX = -1, maxY = -1
		let mass = 0
		let chroma = 0
		for (const m of l.members) {
			for (let i = 0; i < support.length; i++) if (m.support[i] === 1) support[i] = 1
			minX = Math.min(minX, m.box.minX); minY = Math.min(minY, m.box.minY)
			maxX = Math.max(maxX, m.box.maxX); maxY = Math.max(maxY, m.box.maxY)
			mass += m.massFraction
			chroma = Math.max(chroma, m.chroma)
		}
		const span = maxX < 0 ? 0 : Math.hypot(maxX - minX + 1, maxY - minY + 1) / diagonal
		let color = l.color
		let lab = l.lab
		let offArtwork = l.offArtwork
		if (POPULATION_REPRESENTATIVE) {
			// Per-channel median over every member pixel, then the most massive exact triple inside the
			// pooled bar of it, looked up in the full-resolution inventory (else snapped).
			const Ls: number[] = [], As: number[] = [], Bs: number[] = []
			for (let i = 0; i < support.length; i++) if (support[i] === 1) { Ls.push(raster.lab[i * 3]); As.push(raster.lab[i * 3 + 1]); Bs.push(raster.lab[i * 3 + 2]) }
			if (Ls.length > 0) {
				const med = (v: number[]) => { const t = v.slice().sort((x, y) => x - y); return t[Math.floor((t.length - 1) / 2)] }
				const centre: OkLab = [med(Ls), med(As), med(Bs)]
				const counts = new Map<number, number>()
				for (let i = 0; i < support.length; i++) {
					if (support[i] !== 1) continue
					const pl: OkLab = [raster.lab[i * 3], raster.lab[i * 3 + 1], raster.lab[i * 3 + 2]]
					if (okLabDistance(pl, centre) < POOLED_SAME_COLOR_BAR) counts.set(raster.packed[i], (counts.get(raster.packed[i]) ?? 0) + 1)
				}
				let best = -1, bestCount = -1
				for (const [k, c] of counts) if (c > bestCount || (c === bestCount && k < best)) { best = k; bestCount = c }
				if (best >= 0 && inventory.has(best)) { color = colorFromRgb(unpackRgb(best)); lab = centre; offArtwork = false }
				else { const snap = snapToArtwork(centre, inventory, POOLED_SAME_COLOR_BAR); color = colorFromRgb(snap.rgb); lab = snap.lab; offArtwork = snap.offArtwork }
			}
		}
		const eligibleByShape = !offArtwork && (span >= SPAN_MIN || mass >= MASS_MIN)
		// Evidence is computed only for eligible families: an ineligible family never reaches a
		// seat, and hundreds of one-pixel families each cost a full-raster pass otherwise.
		const ink = eligibleByShape ? inkStatistics(support, ground, width, height) : { closedPixels: 0, erosionMortality: 0, groundAdjacency: 0 }
		const inkLike = ink.erosionMortality >= COMPONENT_INK_MORTALITY
		const text = eligibleByShape ? textEvidence(support, width, height) : { components: 0, rows: 0, areaFraction: 0 }
		const textLike = text.rows > 0
		return {
			id,
			color,
			lab,
			offArtwork,
			massFraction: mass,
			span,
			chroma,
			members: l.members,
			ink,
			inkLike,
			text,
			textLike,
			eligible: eligibleByShape,
		}
	})
}


// ---------------------------------------------------------------------------------------------
// Milestone 4 — the pixel-population partition (fg-attribution-1: 84% of foreground moves were
// the partition changing under region churn). Families are built from ALL residual pixels of the
// discovery raster, binned in OKLab at half the pooled bar and leader-linked by bin mass at
// `sameColorBar(pair)`; the representative is a statistic of the family's own pixels (most massive
// exact triple inside the pooled bar of the family's per-channel median), never a region leader's.
// ---------------------------------------------------------------------------------------------

/** [HELD] milestone 4 — OKLab bin edge for the pixel partition: half the pooled bar. */
export const PIXEL_BIN = POOLED_SAME_COLOR_BAR / 2
/** [HELD] milestone 4 — a family below this share of the residual population is dropped before evidence. */
export const PIXEL_FAMILY_MIN_SHARE = 0.001

export function buildFamiliesFromPixels(
	raster: DecodedRaster,
	fit: FieldFit,
	inventory: Inventory,
): Family[] {
	const { width, height } = raster
	const total = width * height
	const ground = new Uint8Array(total)
	for (let i = 0; i < total; i++) if (fit.weights[i] >= GROUND_WEIGHT) ground[i] = 1
	// The residual population: every pixel the fit does not hold as field.
	const bins = new Map<string, { sum: [number, number, number]; pixels: number[] }>()
	let residual = 0
	for (let i = 0; i < total; i++) {
		if (ground[i] === 1) continue
		residual += 1
		const L = raster.lab[i * 3], a = raster.lab[i * 3 + 1], b = raster.lab[i * 3 + 2]
		const key = `${Math.floor(L / PIXEL_BIN)},${Math.floor(a / PIXEL_BIN)},${Math.floor(b / PIXEL_BIN)}`
		let bin = bins.get(key)
		if (!bin) { bin = { sum: [0, 0, 0], pixels: [] }; bins.set(key, bin) }
		bin.sum[0] += L; bin.sum[1] += a; bin.sum[2] += b; bin.pixels.push(i)
	}
	const ordered = [...bins.values()].sort((x, y) => y.pixels.length - x.pixels.length)
	const leaders: { lab: OkLab; color: PaletteColor; pixels: number[] }[] = []
	for (const bin of ordered) {
		const n = bin.pixels.length
		const lab: OkLab = [bin.sum[0] / n, bin.sum[1] / n, bin.sum[2] / n]
		const color = colorFromRgb(unpackRgb(raster.packed[bin.pixels[0]]))
		const leader = leaders.find((l) => okLabDistance(l.lab, lab) < sameColorBar(l.color, color))
		if (leader) for (const p of bin.pixels) leader.pixels.push(p)
		else leaders.push({ lab, color, pixels: bin.pixels.slice() })
	}
	const diagonal = Math.hypot(width, height)
	const out: Family[] = []
	let id = 0
	for (const l of leaders) {
		if (l.pixels.length < PIXEL_FAMILY_MIN_SHARE * residual) continue
		// Population representative: per-channel median, then the most massive exact triple inside the pooled bar of it.
		const Ls: number[] = [], As: number[] = [], Bs: number[] = []
		for (const p of l.pixels) { Ls.push(raster.lab[p * 3]); As.push(raster.lab[p * 3 + 1]); Bs.push(raster.lab[p * 3 + 2]) }
		const med = (v: number[]) => { const s = v.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)] }
		const centre: OkLab = [med(Ls), med(As), med(Bs)]
		const counts = new Map<number, number>()
		for (const p of l.pixels) {
			const lab: OkLab = [raster.lab[p * 3], raster.lab[p * 3 + 1], raster.lab[p * 3 + 2]]
			if (okLabDistance(lab, centre) < POOLED_SAME_COLOR_BAR) counts.set(raster.packed[p], (counts.get(raster.packed[p]) ?? 0) + 1)
		}
		let best = -1, bestCount = -1
		for (const [k, c] of counts) if (c > bestCount || (c === bestCount && k < best)) { best = k; bestCount = c }
		let color: PaletteColor
		let lab: OkLab
		let offArtwork = false
		if (best >= 0 && inventory.has(best)) { color = colorFromRgb(unpackRgb(best)); lab = centre }
		else { const snap = snapToArtwork(centre, inventory, POOLED_SAME_COLOR_BAR); color = colorFromRgb(snap.rgb); lab = snap.lab; offArtwork = snap.offArtwork }
		const support = new Uint8Array(total)
		let minX = width, minY = height, maxX = -1, maxY = -1
		for (const p of l.pixels) { support[p] = 1; const x = p % width, y = (p - x) / width; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y }
		const mass = l.pixels.length / total
		const span = Math.hypot(maxX - minX + 1, maxY - minY + 1) / diagonal
		const chroma = Math.hypot(lab[1], lab[2])
		const eligibleByShape = !offArtwork && (span >= SPAN_MIN || mass >= MASS_MIN)
		const ink = eligibleByShape ? inkStatistics(support, ground, width, height) : { closedPixels: 0, erosionMortality: 0, groundAdjacency: 0 }
		const text = eligibleByShape ? textEvidence(support, width, height) : { components: 0, rows: 0, areaFraction: 0 }
		out.push({
			id: id++, color, lab, offArtwork, massFraction: mass, span, chroma, members: [],
			ink, inkLike: ink.erosionMortality >= COMPONENT_INK_MORTALITY, text, textLike: text.rows > 0, eligible: eligibleByShape,
		})
	}
	return out
}

// ---------------------------------------------------------------------------------------------
// Pre-registration 7 — figure families over Arm B's pigments (`tree-b/`, provenance 3991a6a4).
// B's pigment set churned on 5/100 covers under dither; P5's mark regions, which seed the region
// partition, churn ~40%. One family per pigment; the family's support is the pigment's pixels on
// B's discovery decode; representative = the pigment's exact triple, looked up at full resolution.
// Election, floors and ladder unchanged.
// ---------------------------------------------------------------------------------------------

import { decodeImage as decodeImageB } from "./tree-b/pipeline.ts"
import { buildLaneTrees } from "./tree-b/lanes.ts"
import { retainByPersistence } from "./tree-b/retention.ts"
import { buildPartition } from "./tree-b/patches.ts"
import { buildPigments } from "./tree-b/pigments.ts"

export async function buildFamiliesFromPigments(
	imagePath: string,
	maxEdge: number,
	inventory: Inventory,
	/** the arm's discovery raster and fit, used for the ink ground mask when the dimensions agree */
	rasterD: DecodedRaster,
	fitD: FieldFit,
): Promise<Family[]> {
	const image = await decodeImageB(imagePath, maxEdge)
	const lanes = buildLaneTrees(image)
	const retentions = lanes.map((lane) => retainByPersistence(image, lane.tree))
	const partition = buildPartition(image, lanes, retentions)
	const { pigments, pigmentOfPixel } = buildPigments(image, partition)
	const { width, height } = image
	const total = width * height
	const sameDims = rasterD.width === width && rasterD.height === height
	const ground = new Uint8Array(total)
	if (sameDims) for (let i = 0; i < total; i++) if (fitD.weights[i] >= GROUND_WEIGHT) ground[i] = 1
	const diagonal = Math.hypot(width, height)
	const out: Family[] = []
	for (const pig of pigments) {
		const support = new Uint8Array(total)
		let minX = width, minY = height, maxX = -1, maxY = -1, count = 0
		for (let i = 0; i < total; i++) {
			if (pigmentOfPixel[i] !== pig.id) continue
			support[i] = 1; count++
			const x = i % width, y = (i - x) / width
			if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y
		}
		if (count === 0) continue
		const packed = (pig.repr[0] << 16) | (pig.repr[1] << 8) | pig.repr[2]
		let color: PaletteColor, lab: OkLab, offArtwork = false
		if (inventory.has(packed)) { color = colorFromRgb(pig.repr); lab = pig.reprLab }
		else { const snap = snapToArtwork(pig.reprLab, inventory, POOLED_SAME_COLOR_BAR); color = colorFromRgb(snap.rgb); lab = snap.lab; offArtwork = snap.offArtwork }
		const mass = count / total
		const span = Math.hypot(maxX - minX + 1, maxY - minY + 1) / diagonal
		const eligibleByShape = !offArtwork && (span >= SPAN_MIN || mass >= MASS_MIN)
		const ink = eligibleByShape ? inkStatistics(support, ground, width, height) : { closedPixels: 0, erosionMortality: 0, groundAdjacency: 0 }
		const text = eligibleByShape ? textEvidence(support, width, height) : { components: 0, rows: 0, areaFraction: 0 }
		out.push({ id: pig.id, color, lab, offArtwork, massFraction: mass, span, chroma: Math.hypot(lab[1], lab[2]), members: [], ink, inkLike: ink.erosionMortality >= COMPONENT_INK_MORTALITY, text, textLike: text.rows > 0, eligible: eligibleByShape })
	}
	return out
}

function minTextContrast(subject: PaletteColor, stops: readonly GradientStop[]): number {
	const extremum = minRawContrastOverRamp(subject, stops)
	return extremum === null ? 0 : Math.abs(extremum.raw)
}

function accentVisible(accent: PaletteColor, stops: readonly GradientStop[], floor: number): boolean {
	return firstInvisibleAccentOnRamp(accent, stops, floor, ACCENT_FUNCTIONAL_DISTANCE) === null
}

/** Pre-registration 5 switch: refuse an accent that is not a different artwork colour from the foreground. */
export const ACCENT_MODE_TEST = (process.env.A_ACCENT_MODE_TEST ?? "off") === "on" // pre-registration 5 FAILED its check (a); off
/** Samples along the fg→accent segment for the mode test (a sampling count, not a threshold). */
export const MODE_TEST_SAMPLES = 9

/**
 * Density of the discovery raster's residual pixels near a colour: pixels within the pooled bar.
 * Built once per image by `candidate.ts` and handed to the election.
 */
export type ColourDensity = (lab: OkLab) => number

export function makeColourDensity(raster: DecodedRaster, fit: FieldFit): ColourDensity {
	const total = raster.width * raster.height
	// Residual pixels binned at the pooled bar for a cheap neighbourhood count.
	const cell = POOLED_SAME_COLOR_BAR
	const bins = new Map<string, number[]>()
	for (let i = 0; i < total; i++) {
		if (fit.weights[i] >= GROUND_WEIGHT) continue
		const L = raster.lab[i * 3], a = raster.lab[i * 3 + 1], b = raster.lab[i * 3 + 2]
		const key = `${Math.floor(L / cell)},${Math.floor(a / cell)},${Math.floor(b / cell)}`
		let bin = bins.get(key)
		if (!bin) { bin = []; bins.set(key, bin) }
		bin.push(i)
	}
	return (lab: OkLab) => {
		let count = 0
		const cx = Math.floor(lab[0] / cell), cy = Math.floor(lab[1] / cell), cz = Math.floor(lab[2] / cell)
		for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
			const bin = bins.get(`${cx + dx},${cy + dy},${cz + dz}`)
			if (!bin) continue
			for (const i of bin) {
				const d = Math.hypot(raster.lab[i * 3] - lab[0], raster.lab[i * 3 + 1] - lab[1], raster.lab[i * 3 + 2] - lab[2])
				if (d < cell) count++
			}
		}
		return count
	}
}

/** True when the artwork's residual colour density has no valley between the two colours (one artwork colour). */
export function sameArtworkColour(a: OkLab, b: OkLab, density: ColourDensity): boolean {
	const endMin = Math.min(density(a), density(b))
	// An end with no residual pixels near it is unmeasured, not connected: never collapse on silence.
	if (endMin === 0) return false
	for (let k = 1; k <= MODE_TEST_SAMPLES; k++) {
		const t = k / (MODE_TEST_SAMPLES + 1)
		const p: OkLab = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
		if (density(p) < endMin) return false
	}
	return true
}

export type Assemble = (
	state: Exclude<RelaxationState, "escape">,
	foreground: PaletteColor,
	accent: PaletteColor | null,
	/** milestone 5: the family colour that takes the surface seat under "surface-from-family" */
	surfaceOverride?: PaletteColor | null,
) => { palette: Palette; stops: readonly GradientStop[] }

/**
 * The election. `assemble` builds the full contract object for a (state, fg, accent) so the
 * validator — not a re-implementation of it — decides feasibility.
 */
export function electFigure(
	families: readonly Family[],
	floors: ResolvedContrastFloors,
	assemble: Assemble,
	surfaceAlreadyCollapsed: boolean,
	density: ColourDensity | null = null,
): FigureChoice {
	const eligible = families.filter((f) => f.eligible)
	// Milestone 5: when the field stage found no surface (collapsed upstream), a mark family with
	// real support may take the surface seat, flat, before the surface is given up.
	// v0.4.1: a pass that requires an accent runs first for both surface states, so taking the
	// surface from a family never costs the accent while a surface-collapsed palette with an accent
	// exists; a second pass without that requirement follows.
	const passes: { state: Exclude<RelaxationState, "escape">; requireAccent: boolean }[] = surfaceAlreadyCollapsed
		? (SURFACE_FROM_FAMILY
			? [{ state: "surface-from-family", requireAccent: true }, { state: "surface-collapsed", requireAccent: true }, { state: "surface-from-family", requireAccent: false }, { state: "surface-collapsed", requireAccent: false }]
			: [{ state: "surface-collapsed", requireAccent: false }])
		: (SURFACE_FROM_FAMILY
			? [{ state: "as-decided", requireAccent: false }, { state: "flat", requireAccent: false }, { state: "surface-from-family", requireAccent: true }, { state: "surface-collapsed", requireAccent: true }, { state: "surface-from-family", requireAccent: false }, { state: "surface-collapsed", requireAccent: false }]
			: [{ state: "as-decided", requireAccent: false }, { state: "flat", requireAccent: false }, { state: "surface-collapsed", requireAccent: false }])
	const textFloor = floors.minTextContrast.effectiveRawMagnitude
	const accentFloor = floors.minAccentContrast.effectiveRawMagnitude
	const refusals: Record<string, number> = {}
	const trace: Record<string, { clearedFloor: number; visibleAccents: number; refusals: Record<string, number> }> = {}

	for (const { state, requireAccent } of passes) {
		// Surface candidates for "surface-from-family": eligible families by mass, largest first; the
		// validator decides distinctness from the background. Other states: one pass with no override.
		let feasibleForegrounds = 0
		// A family whose colour is the background's own (the assembled palette would read as a declared
		// collapse) is not a surface candidate: the seat needs a second colour, not the first one again.
		const surfaceOptions: (Family | null)[] = state === "surface-from-family"
			? eligible
				.filter((f) => f.massFraction >= SURFACE_FAMILY_MIN_MASS)
				.filter((f) => !assemble(state, f.color, null, f.color).palette.collapse.surfaceCollapsed)
				.sort((a, b) => b.massFraction - a.massFraction)
			: [null]
		for (const surfaceFamily of surfaceOptions) {
		const surfaceColor = surfaceFamily?.color ?? null
		// Foreground candidates, ordered: ink → legibility → mass → chroma.
		const probe = assemble(state, eligible[0]?.color ?? colorFromRgb([0, 0, 0]), null, surfaceColor).stops
		const scored = eligible
			.map((f) => ({ f, contrast: minTextContrast(f.color, probe) }))
			.filter((s) => s.contrast >= textFloor)
			.sort((a, b) =>
				Number(b.f.textLike) - Number(a.f.textLike) ||
				b.f.text.areaFraction - a.f.text.areaFraction ||
				b.contrast - a.contrast ||
				b.f.massFraction - a.f.massFraction ||
				b.f.chroma - a.f.chroma)
		trace[`${state}${requireAccent ? "+accent" : ""}`] = { clearedFloor: scored.length, visibleAccents: -1, refusals: {} }
		// The accent conjunction is a property of (family, ramp): computed once per state, not per pair.
		const visibleAccents = eligible
			.filter((a) => accentVisible(a.color, probe, accentFloor))
			.sort((a, b) => b.massFraction - a.massFraction || b.chroma - a.chroma)
		trace[`${state}${requireAccent ? "+accent" : ""}`].visibleAccents = visibleAccents.length
		for (const { f: fg } of scored) {
			if (surfaceFamily !== null && fg.id === surfaceFamily.id) continue
			// Accent candidates for this foreground: mass → chroma among visible families other than it.
			const accents = visibleAccents
				.filter((a) => a.id !== fg.id && (surfaceFamily === null || a.id !== surfaceFamily.id))
				// Pre-registration 5: an accent that is not a different artwork colour from the foreground is refused.
				.filter((a) => !(ACCENT_MODE_TEST && density !== null && sameArtworkColour(fg.lab, a.lab, density)))
			for (const accent of requireAccent ? accents : [...accents, null]) {
				const { palette } = assemble(state, fg.color, accent?.color ?? null, surfaceColor)
				const verdict = validatePalette(palette)
				if (verdict.valid) {
					return { state, foreground: fg, accent, surface: surfaceFamily, families, feasibleForegrounds: feasibleForegrounds + 1, refusals, trace }
				}
				for (const v of verdict.violations) {
					const code = (v as any).code ?? String(v)
					refusals[code] = (refusals[code] ?? 0) + 1
					const tk = `${state}${requireAccent ? "+accent" : ""}`
					trace[tk].refusals[code] = (trace[tk].refusals[code] ?? 0) + 1
				}
			}
		}
		}
		if (feasibleForegrounds > 0) break
	}
	return { state: "escape", foreground: null, accent: null, surface: null, families, feasibleForegrounds: 0, refusals, trace }
}
