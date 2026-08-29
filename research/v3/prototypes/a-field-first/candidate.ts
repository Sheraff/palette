/**
 * P5 field-fit — the candidate (W-INTEG, wave 2).
 *
 * Assembly, and only assembly: this module owns no perceptual decision of its own. It runs the five
 * wave-1 modules in the order `SPEC.md`'s pipeline table fixes, turns their readings into a contract
 * `Palette`, and records what happened in the `Diagnostics` sidecar `diagnose.ts` prints. Every
 * threshold it consults is either the contract's (`POOLED_SAME_COLOR_BAR`,
 * `DEFAULT_CONTRAST_PARAMETERS`) or a wave-1 module's; there is no new number here.
 *
 * ## The order, and the four places assembly makes a decision
 *
 * `decodeAndInventory` → `fitField` → `readRamp` → snap the two field ends → **re-decide the
 * gradient on the snapped ends** → `readOverlay` against those ends → publish the overlay's
 * representatives → escape, if the overlay offered nothing.
 *
 * 1. **The gradient boolean is decided here, on the published colours** (SPEC decision 2). `ramp.ts`
 *    decides it on the continuous targets, which is a proxy: it is the caller who knows what was
 *    actually published. `sameColor(background, surface)` ⇒ the surface collapses **exactly** onto
 *    the background (decision 2's own word) and `gradient` is `null`. Exact collapse rather than
 *    "publish both and set the flag" is not a nicety: the contract's invariant 3 refuses
 *    near-identical-but-unequal as hard as it refuses equal-without-flag, so the only legal answer to
 *    "these two snapped inside the bar of each other" is one colour.
 * 2. **The guide stop is re-earned post-snap — by re-running the rule, not by re-checking a stale
 *    vertex.** `ramp.ts`'s excursion test ran on the pre-snap targets and says so in its own header;
 *    snapping moves each vertex, so the polyline that earned a stop may no longer beat the chord.
 *    **v0.7.1: the quantity is decision 17's** — the fitted colour path `g(t)` against the polyline,
 *    not the polyline's distance to the nearest occupied colour, which is still measured and still
 *    reported (`residualExcursion`) but decides nothing. That change is what forces re-selection
 *    rather than re-checking: the path sits one to three bars off the chord, so a sub-bar move at each
 *    end rotates the chord by more than a bar's worth of path excursion, and the stop chosen against
 *    the pre-snap chord was chosen in the wrong frame (measured on `16a8247378`, `bestGuideStop`'s
 *    note). `ramp.ts` decides *whether* the cover wants a stop; `bestGuideStop` — its function, not a
 *    copy of its rule — is invoked here a second time to decide *which*, on the colours that will be
 *    drawn. It returns an exact occupied triple, so the stop is published without a second snap.
 *    **What is not re-decided here is ramp-versus-two-blocks**: that is the t-continuity
 *    discriminator's call, it is made once, on the field's own inlier mass, and a snapped vertex
 *    cannot change what the picture is.
 * 3. **Overlay roles are published as their cluster's representative triple, not as its centre.**
 *    The representative *is* an exact source pixel (`overlay.ts` header, choice 1), so invariant 2 is
 *    satisfied by publishing it directly — snapping a cluster centre would be a second, weaker route
 *    to the same guarantee. `snapToArtwork` is used only for the two field ends, whose targets are
 *    continuous field values that belong to no pixel in particular.
 * 4. **Collapses are measured on the published hex**, never asserted from upstream intent, because
 *    invariant 1 checks the flag against exact hex equality and nothing else.
 *
 * ## The no-field fork, v0.5: components, then the retreat
 *
 * `noField` is a **trigger**, not a verdict (SPEC decision 12; `E2_BRIEF.md`). When the one global
 * surface explains less than half the image, this module asks `fitFieldComponents` for the pool of
 * field-like components — the same robust fit, run again on what nothing has explained yet — and
 * reads the roles off the pool:
 *
 *  - **background and gradient** come from the most extensive component, read by the *existing*
 *    `readRamp` over a `FieldFit` view of that component (`components.ts`), so the ramp is the
 *    component's own ramp over its own support and no ramp code learned about components;
 *  - **surface** is the component's far end when its ramp separates, else the **second** component
 *    when one exists and separates (arm-f §2.5's two-component reading — the polaroid), else
 *    collapsed;
 *  - **overlay** measures against the pool: `compositeFieldFit` gives `overlay.ts` a `fieldAt` that
 *    is the *local* component's surface and weights that call a pixel field iff some component
 *    explains it. This is arm-f's original local-field semantics; the old global-affine
 *    approximation was the one-component case of it.
 *  - **retreat** fires only when no component qualifies, and is otherwise unchanged (highest
 *    field-mass triple on the kept fit's weights, decision 9's pick-and-state).
 *
 * **Order of precedence between the ramp and the second component, stated.** `E2_BRIEF.md` lists the
 * second component first and the ramp's far end as the fallback. It is implemented the other way
 * round — *a component that is a ramp publishes its ramp* — because background and surface are the
 * ramp's two ends in the contract (`stops[0]` and `stops[n-1]` **are** the roles), so the far end
 * and the second component compete for one slot rather than compose. Giving the slot to the second
 * component would publish a "gradient" running between two different fields, and would lose exactly
 * the reading decision 12 pulled E2 forward to get ("we would expect such a gorgeous gradient")
 * whenever the picture also happens to hold a second flat area. The polaroid case is untouched by
 * the choice: two flat components have no ramp to separate, so the second component takes the
 * surface. Both of the brief's synthetic obligations pass under this order; obligation (a) does not
 * pass under the other one.
 *
 * **What the `Diagnostics` say about the fork (v0.5.1).** `noField && gradient` is a component ramp;
 * `noField && twoBlockFallback` is a two-component (two flat colours) reading; `noField` with neither
 * used to be a single flat component **or** the retreat, indistinguishable in the sidecar because both
 * publish one colour with the surface collapsed. `types.ts` now carries the two fields that separate
 * them, and this module is the only thing that fills them:
 *
 *  - `fieldComponents` — how many components the pool accepted, and **0 when the recursion never ran**
 *    (the global fit explained half the image). A retreat is also 0, which is why it needs the second
 *    field: 0-because-not-asked and 0-because-nothing-qualified differ by `noField`.
 *  - `retreat` — true on exactly one code path, decision 9's declared retreat below, and set where
 *    that path is taken rather than inferred afterwards from the shape of the palette. It is the
 *    "declared, never silent" half of decision 9 made machine-readable.
 *
 * `Analysis.fieldComponents` still carries the whole pool for anything that needs more than a count.
 *
 * ## Deviations from `SPEC.md`, stated
 *
 * - **The accent is collapsed when the two published colours are the same colour.** `overlay.ts`
 *   guarantees its accent is separated from its foreground *at the cluster centres*; this module
 *   publishes representatives, which sit within a bar of their centres, so the published pair can be
 *   closer than the pair that was judged. Decision 8's terminal clause ("no candidate ⇒ accent
 *   collapses to foreground exactly") is the answer, applied to the published colours. The guard is
 *   `sameColor` and nothing else: decision 7's second ruling of 2026-08-04 refuses
 *   `FOREGROUND_ACCENT_SEPARATION_DISTANCE` = 0.07444 as a collapse guard, so the
 *   `I3.foreground-accent-not-separated` rows the contract raises against this candidate are
 *   recorded upward as a contract-constant conflict and are deliberately not chased here.
 *
 * ## Where the foreground's contract feasibility is enforced
 *
 * Not here — `overlay.ts`, in the foreground loop, per decision 7's first ruling of 2026-08-04. It
 * already receives the snapped ends as `fieldEnds`, so it is the one place that can apply the
 * constraint *before* max-overlay-mass picks a winner; filtering after selection would have thrown
 * away the best surviving cluster rather than skipping the infeasible one.
 *
 * ## Where the four roles are assigned, v0.8.0
 *
 * The two ink roles are now chosen **together**, by `src/assignment.ts`, under SPEC decision 18
 * (round-3 ruling R5): feasibility, then how many of the artwork's identity families the four
 * published roles cover between them, then the existing per-role rankings as tie-breaks. This module
 * is unchanged by that — it still calls `readOverlay` once, against the ramp it built, and publishes
 * the representatives it gets back. Two consequences worth stating, because both are visible in a
 * delta table:
 *
 *  - **The field roles are the assignment's fixed inputs.** Background and surface are decided above,
 *    by the field reading, and decision 18 does not reach back into them; the precedence note above
 *    (a component that is a ramp publishes its ramp) is what makes the surface a decided quantity
 *    rather than a second option. A cover whose field moves in v0.8.0 moved for some other reason.
 *  - **The accent's published-pair collapse guard below is now unreachable in practice**, because
 *    decision 14's twin exclusion — a radius of `ACCENT_FG_EXCLUSION_MULTIPLE` bars, never fewer than
 *    one — is enforced inside the solve on the same published representatives this guard tests. It
 *    stays, unchanged, as decision 8's terminal clause in its own words.
 *
 * ## Which components are offered to the ink pool, v0.8.1
 *
 * Decision 18's ruling (a) unions the field-like components that carry **no field role** into the
 * candidate pool for foreground and accent (arm-f §2.4). *Which* components those are is assembly's
 * question, not the overlay's, because it is exactly the complement of what the field reading above
 * decided, so this module computes it and `overlay.ts` receives a list:
 *
 *  - `components[0]` always carries background (and the surface, when its own ramp separates) — it is
 *    slotted, and never offered;
 *  - `components[1]` is slotted **only** on the two-component reading, which is the one branch that
 *    gives it the surface. When the primary published its own ramp instead, the second component
 *    carries nothing and is offered;
 *  - every other accepted component is offered.
 *
 * **v0.8.2 changes what the pool's entries are ranked by, not which ones there are.** Decision 18's
 * scale-mixing ruling orders foreground candidates class-first (`src/overlay.ts`'s class block), so
 * this list is unchanged and so is every gate; what moves is which member of it takes the foreground
 * when a ground-shaped region and an ink both clear the floors.
 *
 * Two things are deliberately *not* offered. **Ink-vetoed components** (decision 15a) are not in
 * `FieldReading.components` at all — the veto leaves them in `attempts` with their pixels unclaimed,
 * which is precisely how "it stays in the pool as overlay material" is already implemented, so
 * offering them here would enter the same colour twice. And on the **retreat** the pool is empty, so
 * there is nothing to offer; the retreat's roles come from the overlay exactly as before. A cover the
 * global fit explained never runs the recursion, so its list is empty and v0.8.1 cannot move it.
 */

import {
	CONTRACT_VERSION,
	FOREGROUND_ACCENT_SEPARATION_DISTANCE,
	POOLED_SAME_COLOR_BAR,
} from "../../src/contract/constants.ts"
import {
	colorDistance,
	colorFromRgb,
	colorFromHex,
	rgbToOkLab,
	sameColor,
	sameColorBar,
} from "../../src/contract/color.ts"
import { DEFAULT_CONTRAST_PARAMETERS, resolveContrastParameters } from "../../src/contract/invariants.ts"
import { minRawContrastOverRamp } from "../../src/contract/ramp.ts"
import type {
	GradientStop,
	NonSourceColorEscape,
	OkLab,
	Palette,
	PaletteColor,
	ResolvedContrastFloors,
} from "../../src/contract/types.ts"
import { hashFileBytes } from "../../src/devloop/code-version.ts"
import type { CandidatePalette } from "../../src/devloop/types.ts"

import {
	componentCentre,
	componentFieldFit,
	compositeFieldFit,
	fieldFitWithoutInk,
} from "./src/components.ts"
import type { FieldReading } from "./src/components.ts"
import { decodeAndInventory, packRgb, unpackRgb } from "./src/decode.ts"
import { fitField, fitFieldComponents } from "./src/fieldfit.ts"
import type { AssignmentTrace } from "./src/assignment.ts"
import {
	ACCENT_FG_EXCLUSION_MULTIPLE,
	FOREGROUND_MIN_RAW_APCA,
	readOverlay,
} from "./src/overlay.ts"
import type { ComponentCandidateReport } from "./src/overlay.ts"
import { readMarks } from "./src/marks.ts"
import { buildFamilies, buildFamiliesFromPigments, buildFamiliesFromPixels, electFigure, makeColourDensity } from "./src/figure.ts"
import type { Family, FigureChoice } from "./src/figure.ts"
import { retreatByGeometry } from "./src/retreat.ts"
import type { RetreatCandidate, RetreatChoice } from "./src/retreat.ts"
import type { MarkReading } from "./src/marks.ts"
import {
	bestGuideStop,
	highestFieldMassTriple,
	pathExcursion,
	pathToPolylineExcursion,
	readRampDetailed,
} from "./src/ramp.ts"
import { snapToArtwork } from "./src/snap.ts"
import type {
	Diagnostics,
	FieldFit,
	Inventory,
	MarginReport,
	PairMargin,
	RampContinuity,
	RampReading,
} from "./src/types.ts"

/** The name this candidate is known by in run ids, cache paths and the viewer. */
export const candidateId = "a-field-first" // v0.0: P5 v0.9.2 substrate ported verbatim; see PROVENANCE.md

/**
 * `PaletteMetadata.algorithmVersion`. A label, not a measurement — the cache keys on source hashes.
 *
 * **v0.9.2 ships the family self-coherence gate**, which v0.9.1 measured and deliberately did not
 * wire. A mark or region contributes an identity family only if at least half of its own pixels lie
 * within `COHERENCE_GATE_BAR_MULTIPLE` bars of the colour it publishes — so the blend median of a
 * whole illustration no longer defines what the artwork's identity is. The radius is the gate's own
 * `[UNCALIBRATED]` constant carrying its own three-anchor bracket, not a reuse of the family-merge
 * radius the ruling first named (at which the gate failed on its own anchor); `src/marks.ts` has the
 * curves, the window `[5, 10]`, and why 8 here and 8 in `ACCENT_FG_EXCLUSION_MULTIPLE` are a
 * coincidence rather than one number.
 *
 * **Three of the 31 dev covers move against v0.9.0, all on the accent**: `a8942d6547` (round-3 item
 * 7, a silent STRONG) is restored to `#009cff` byte-identically to v0.8.2, `16a8247378` moves
 * `#746045` → `#736e6a`, and `21256ce593` moves `#070be9` → `#081bfb`. NARCOSIS and all three
 * round-4 silent STRONGs are byte-identical. What the gate does **not** move is `9646be9b20`: it is
 * not a pool gate, so round 4's identity ask stays open (`tests/assignment.test.ts`).
 */
export const ALGORITHM_VERSION = "a-field-first-0.5.0"
/** Milestone 4 switch: "pixels" (new) | "regions" (v0.2.0 path; byte-identity guarded). */
export const FAMILY_PARTITION: "pixels" | "regions" | "pigments" = (process.env.A_FAMILY_PARTITION as "pixels" | "regions" | "pigments") || "pigments" // v0.5.0 (pre-registration 7): families over Arm B's pigments; "regions" = v0.4.2 path; "pixels" measured worse (robustness-v0.3.json) // P5 v0.9.2 substrate + Arm A figure stage, bounded discovery, geometric retreat
/** [HELD] Arm A — long edge of the discovery raster (marks/families/retreat). P5 measured its mark read at 0.66 s here. */
export const DISCOVERY_MAX_EDGE = 640
/** Pre-registration 2 switch: geometry-first retreat (true) vs P5's mass retreat (false). Set by the experiment's branch. */
export let RETREAT_BY_GEOMETRY = true
/** Experiment switch (pre-registration 2 runner only). */
export function setRetreatByGeometry(on: boolean): void { RETREAT_BY_GEOMETRY = on }

/** `[INHERITED]` — the pinned decoder, and `PHASE_0_DECISIONS.md` §1's no-resample rule, stated. */
export const PREPROCESSING_VERSION = "sharp-0.33.5/srgb/no-resample"

/**
 * The two literals the contract's escape clause permits, as `PaletteColor`s.
 *
 * `[INHERITED]` — `ESCAPE_COLORS` in `src/contract/constants.ts`. Built here rather than imported as
 * strings so the hex spelling is the branded canonical one and cannot drift.
 */
const ESCAPE_WHITE = colorFromHex("#ffffff")
const ESCAPE_BLACK = colorFromHex("#000000")

/**
 * Decision 5's acceptance rule, re-applied to the snapped polyline.
 *
 * Deliberately the same two clauses `ramp.ts` applies pre-snap — under the bar outright, or a
 * reduction larger than the measurement's own resolution — because a stop that has to be re-earned
 * should be re-earned against the rule it was granted under, not a looser or a stricter one. The
 * `≥2×` prong both files used until v0.6 was deleted by decision 5's ruling of 2026-08-05 in the same
 * edit, on both sides of the snap.
 */

/**
 * **Decision 17's numbers, on the published polyline.** `null` when no gradient was published, so no
 * interpolation was drawn for a path to lead through.
 *
 * Carried on `Analysis` rather than in the `Diagnostics` sidecar only because `src/types.ts` is the
 * orchestrator's file; the fields are proposed for `Diagnostics` in `reports/wp13-types.md`. Everything
 * else about them is ordinary sidecar: measured after the decision, printed by `diagnose.ts`, read by
 * nothing that decides.
 */
export type PathExcursionReport = Readonly<{
	/** Path → the straight chord between the **snapped** ends: the quantity that asks for a stop. */
	chord: number
	/** Path → the polyline actually published. Equal to `chord` when no interior stop survived. */
	published: number
	/** The measurement's noise floor: the worst band mean's own standard error. */
	precision: number
	/** Half the widest gap between consecutive path samples. Reported only (see `pathLargestGap`). */
	largestGap: number
	/** Worst path deviation *outside* the ramp's span — an endpoint signal. Reported only. */
	beyondEnds: number
	/** How many equal-mass bands of the ramp carried inlier weight (at most `PATH_BANDS`). */
	samples: number
}>

/** Everything `diagnose.ts` prints, and everything `paletteOf` throws away. */
export type Analysis = Readonly<{
	palette: Palette
	diagnostics: Diagnostics
	/** SPEC decision 17's ramp-path excursion, re-measured on the published (snapped) polyline. */
	pathExcursion: PathExcursionReport | null
	/**
	 * SPEC decision 18's joint solve: the identity set, the two shortlists, the enumeration counts and
	 * whether coverage or the per-role preference decided the palette. `null` when no assignment was
	 * solved (no overlay, or the escape path).
	 *
	 * Carried here rather than in the `Diagnostics` sidecar for the same reason `pathExcursion` is —
	 * `src/types.ts` is the orchestrator's file, and the field is proposed in `reports/wp14-types.md`.
	 * Everything else about it is ordinary sidecar: measured by the decision, printed by `diagnose.ts`,
	 * read by nothing that decides.
	 */
	assignment: AssignmentTrace | null
	/**
	 * SPEC decision 18(a)'s union from the component side: one row per field-like component offered to
	 * the ink pool, with its published colour, its field mass and whether it was admitted, feasible and
	 * legible. Empty whenever no component was offered. Sidecar, for the same reason as the two above.
	 */
	componentCandidates: readonly ComponentCandidateReport[]
	/** The fit's kept order, for the decision-9 deviation note above. */
	fieldOrder: 0 | 1
	/**
	 * The component pool, or `null` when the global fit explained half the image and the recursion
	 * never ran. `null` is therefore also the proof that a fully-explained cover takes v0.4.1's path
	 * unchanged — see the guard in `analyzeImage`.
	 */
	fieldComponents: FieldReading | null
	/**
	 * v0.9.0's mark/region reading — the scale the sweep chose, its whole `N(r)` curve, and every
	 * entry with its spatial mass, chroma and shape verdicts.
	 *
	 * Carried here for the same reason `assignment` and `pathExcursion` are (`src/types.ts` is the
	 * orchestrator's file; the shapes are proposed in `reports/wv9a-types.md`). Unlike those two this
	 * one is **not** pure sidecar — `readOverlay` reads it — so it is the input to two decisions and
	 * the print here is the record of what they were given.
	 */
	marks: MarkReading
}>

// ---------------------------------------------------------------------------------------------
// Margin reporting (v0.6) — the numbers the reviewer grades, beside the numbers the contract passes
// ---------------------------------------------------------------------------------------------
//
// The shapes (`PairMargin`, `MarginReport`) moved into `src/types.ts` in v0.6.1, with the reviewer's
// rationale, when `Diagnostics` gained the `margins` field; what stays here is the measurement, which
// is assembly's job. The two gate constants come from `overlay.ts` directly — v0.6 kept `REPORTED_`
// copies of them because that module had no exports for them, and v0.6.1 deletes both copies.
//
// **Reporting only, and structurally so**: it runs on the finished `palette`, after every decision,
// and nothing above reads its result. That is the same discipline `invariants.ts` applies to its own
// observation sink.

function pairMargin(
	pair: string,
	first: { path: string; color: PaletteColor },
	second: { path: string; color: PaletteColor },
	elevated: boolean,
	collapsed: boolean,
): PairMargin {
	const distance = colorDistance(first.color, second.color)
	const same = sameColorBar(first.color, second.color)
	// Invariant 3's elevated cell, reproduced exactly: `max`, never a replacement.
	const bar = elevated ? Math.max(same, FOREGROUND_ACCENT_SEPARATION_DISTANCE) : same
	return {
		pair,
		first: first.color.hex,
		second: second.color.hex,
		distance,
		bar,
		ratio: bar > 0 ? distance / bar : 0,
		collapsed,
	}
}

/** Every margin the contract's judgements turn on, measured on the published palette. */
function reportMargins(
	palette: Palette,
	stops: readonly GradientStop[],
	contrast: ResolvedContrastFloors,
): MarginReport {
	const { background, surface, foreground, accent } = palette.roles
	const roles = {
		background: { path: "roles.background", color: background },
		surface: { path: "roles.surface", color: surface },
		foreground: { path: "roles.foreground", color: foreground },
		accent: { path: "roles.accent", color: accent },
	} as const
	const surfaceCollapsed = palette.collapse.surfaceCollapsed
	const accentCollapsed = palette.collapse.accentCollapsed

	const pairs: PairMargin[] = [
		pairMargin("background×surface", roles.background, roles.surface, false, surfaceCollapsed),
		pairMargin("foreground×accent", roles.foreground, roles.accent, true, accentCollapsed),
		pairMargin("foreground×background", roles.foreground, roles.background, false, false),
		pairMargin("foreground×surface", roles.foreground, roles.surface, false, surfaceCollapsed),
		pairMargin("accent×background", roles.accent, roles.background, false, false),
		pairMargin("accent×surface", roles.accent, roles.surface, false, surfaceCollapsed),
	]

	// The foreground against the whole rendered ramp, at the contract's own sampling density: this is
	// the quantity invariant 4 enforces and decision 13's floor gates, side by side.
	const extremum = minRawContrastOverRamp(foreground, stops)
	const minRawApca = extremum === null || !Number.isFinite(extremum.raw)
		? 0
		: Math.abs(extremum.raw)
	const floor = Math.max(
		contrast.minTextContrast.effectiveRawMagnitude,
		FOREGROUND_MIN_RAW_APCA,
	)

	const twinDistance = colorDistance(accent, foreground)
	const twinBar = sameColorBar(accent, foreground)
	const twinRatio = twinBar > 0 ? twinDistance / twinBar : 0

	return {
		pairs,
		foregroundLegibility: {
			minRawApca,
			floor,
			ratio: floor > 0 ? minRawApca / floor : 0,
		},
		accentTwin: {
			distance: twinDistance,
			bar: twinBar,
			ratio: twinRatio,
			exclusionMultiple: ACCENT_FG_EXCLUSION_MULTIPLE,
			clearance: twinRatio / ACCENT_FG_EXCLUSION_MULTIPLE,
			collapsed: accentCollapsed,
		},
	}
}

function labOf(color: PaletteColor): OkLab {
	return rgbToOkLab(color.rgb)
}

/** The representative of an overlay cluster is already an exact source triple. */
function colorOfRepresentative(packed: number): PaletteColor {
	return colorFromRgb(unpackRgb(packed))
}

/**
 * SPEC decision 10's literal choice: whichever of white and black is **further in lightness** from
 * the published background. The absence test is the caller's and lives at the call site, because it
 * decides two different things — which colour to publish, and whether an escape is declared at all.
 */
function escapeLiteralFor(background: PaletteColor): PaletteColor {
	const backgroundLightness = labOf(background)[0]
	const toWhite = Math.abs(labOf(ESCAPE_WHITE)[0] - backgroundLightness)
	const toBlack = Math.abs(labOf(ESCAPE_BLACK)[0] - backgroundLightness)
	return toWhite >= toBlack ? ESCAPE_WHITE : ESCAPE_BLACK
}

function presentInArtwork(inventory: Inventory, color: PaletteColor): boolean {
	return inventory.has(packRgb(color.rgb))
}

/**
 * Run the whole pipeline once, keeping every reading the diagnostics quote.
 *
 * `paletteOf` is this function with the sidecar dropped; `diagnose.ts` is this function with the
 * sidecar printed. There is one implementation so the two can never disagree about what a palette
 * was, which is the whole point of the sidecar being assembled here rather than re-derived there.
 */
export async function analyzeImage(imagePath: string): Promise<Analysis> {
	const { raster, inventory } = await decodeAndInventory(imagePath)
	const fit = fitField(raster)
	// Arm A: the DISCOVERY raster — long edge bounded to DISCOVERY_MAX_EDGE. Marks, families and the
	// no-field retreat are read here; every published colour is an exact full-resolution triple.
	const discovery = Math.max(raster.width, raster.height) > DISCOVERY_MAX_EDGE
		? await decodeAndInventory(imagePath, DISCOVERY_MAX_EDGE)
		: { raster, inventory }
	const rasterD = discovery.raster
	const contentHash = await hashFileBytes(imagePath)
	const fitD = rasterD === raster ? fit : fitField(rasterD)
	let retreatChoice: RetreatChoice | null = null
	let retreatCandidates = 0
	const contrast = resolveContrastParameters(DEFAULT_CONTRAST_PARAMETERS)

	// --- the field ends ---------------------------------------------------------------------------
	//
	// The whole-image reading first. When it explains half the image (`!noField`) this *is* the
	// reading and nothing below runs: the component recursion is guarded by the same trigger
	// decision 12 names, so a fully-explained cover takes v0.4.1's path instruction for instruction.
	let detail = readRampDetailed(fit, raster, inventory)
	let ramp: RampReading = detail.reading
	let continuity: RampContinuity | null = detail.continuity
	// What overlay measures against. The global affine field, until a component pool replaces it.
	let overlayFit: FieldFit = fit
	let fieldComponents: FieldReading | null = null
	let twoComponentReading = false
	// Set on the one branch that takes decision 9's retreat, never inferred from the published shape.
	let declaredRetreat = false

	let backgroundTarget = ramp.backgroundTarget
	let surfaceTarget = ramp.surfaceTarget
	let gradientCandidate = ramp.gradientCandidate

	if (fit.noField) {
		fieldComponents = fitFieldComponents(raster)
		const primary = fieldComponents.components[0]
		if (primary !== undefined) {
			// The component's own ramp, by the existing machinery reading a support-restricted view.
			detail = readRampDetailed(componentFieldFit(primary, raster), raster, inventory)
			ramp = detail.reading
			continuity = detail.continuity
			overlayFit = compositeFieldFit(fieldComponents, raster, fit)
			backgroundTarget = ramp.backgroundTarget
			surfaceTarget = ramp.surfaceTarget
			gradientCandidate = ramp.gradientCandidate
			const second = fieldComponents.components[1]
			// The two-component reading: only when the first component has no ramp of its own to
			// publish (see the header's precedence note). `componentCentre` is the component's field
			// at the support's own weighted centre — the colour that component *is*, where it is.
			if (!gradientCandidate && second !== undefined) {
				surfaceTarget = componentCentre(second)
				twoComponentReading = true
			}
		} else {
			// Decision 9's declared retreat, reached only now that no component qualified — including
			// the case decision 15a creates, where the only extensive component was ink-shaped and was
			// vetoed. `fieldFitWithoutInk` is what makes the veto hold on this path: the vetoed claim's
			// pixels are not field, so they neither rank in the retreat's field mass nor sit outside the
			// overlay. On a cover with no veto the view is the fit itself and this branch is unchanged.
			declaredRetreat = true
			gradientCandidate = false
			const retreatFit = fieldFitWithoutInk(fit, fieldComponents, raster)
			overlayFit = retreatFit
			// Arm A pre-registration 2: the ground among the fit's REJECTED structure, by geometry.
			const readingD = rasterD === raster ? fieldComponents : fitFieldComponents(rasterD)
			const marksD = readMarks(rasterD, fitD, readingD)
			const candidates: RetreatCandidate[] = [
				...readingD.attempts.filter((a) => a.extensive).map((a) => ({ source: "attempt" as const, support: a.claim, lab: a.seed, packed: null })),
				...marksD.marks.filter((m) => m.kind === "region").map((m) => ({ source: "region" as const, support: m.support, lab: m.lab, packed: m.representative })),
			]
			retreatCandidates = candidates.length
			const geometric = RETREAT_BY_GEOMETRY ? retreatByGeometry(candidates, rasterD.width, rasterD.height, inventory).choice : null
			retreatChoice = geometric
			if (geometric !== null) {
				backgroundTarget = geometric.lab
				surfaceTarget = geometric.lab
			} else {
				const retreatTriple = highestFieldMassTriple(retreatFit, raster, inventory)
				if (retreatTriple) {
					backgroundTarget = retreatTriple.lab
					surfaceTarget = retreatTriple.lab
				} else {
					surfaceTarget = backgroundTarget
				}
			}
		}
	}

	const backgroundSnap = snapToArtwork(backgroundTarget, inventory, POOLED_SAME_COLOR_BAR)
	// Identical targets snap identically; the call is skipped rather than repeated.
	const surfaceSnap = surfaceTarget === backgroundTarget
		? backgroundSnap
		: snapToArtwork(surfaceTarget, inventory, POOLED_SAME_COLOR_BAR)

	const background = colorFromRgb(backgroundSnap.rgb)
	const snappedSurface = colorFromRgb(surfaceSnap.rgb)

	// --- decision 2, on the published colours -------------------------------------------------------
	const surfaceCollapses = sameColor(background, snappedSurface)
	const surface = surfaceCollapses ? background : snappedSurface
	const surfaceLab: OkLab = surfaceCollapses ? backgroundSnap.lab : surfaceSnap.lab
	const publishGradient = gradientCandidate && !surfaceCollapses

	// --- decisions 5 and 17, re-earned on the snapped ends -------------------------------------------
	let interiorStop: { color: PaletteColor; position: number } | null = null
	let residualExcursion = ramp.residualExcursion
	let pathReport: PathExcursionReport | null = null
	if (publishGradient) {
		// The occupied-colour distance: reported (decision 17 keeps it as the "stays on-artwork" half),
		// no longer the quantity anything here compares against.
		const chordOccupied = pathExcursion(inventory, [backgroundSnap.lab, surfaceLab])
		residualExcursion = chordOccupied
		// Decision 17's quantity, re-measured against the snapped chord. The path itself is the fit's
		// and does not move when a vertex snaps — only the polyline it is measured against does.
		const samples = detail.path?.samples ?? []
		const precision = detail.path?.precision ?? 0
		const chordPath = pathToPolylineExcursion(samples, [backgroundSnap.lab, surfaceLab])
		pathReport = {
			chord: chordPath.max,
			published: chordPath.max,
			precision,
			largestGap: detail.path?.largestGap ?? 0,
			beyondEnds: chordPath.beyondEnds,
			samples: samples.length,
		}
		{
			// **The stop is decided here, by re-running the rule on the published colours.**
			// `ramp.ts` applies decision 17's rule to the fit's own targets, and that reading is the
			// pre-snap **proxy** — the same standing this module's header gives `ramp.ts`'s gradient
			// boolean (item 1), which is likewise re-decided here on the published colours. It has to be
			// re-decided rather than re-checked: the path sits one to three bars off the chord, so a
			// sub-bar move at each end rotates the chord by more than a bar's worth of path excursion,
			// and both *whether* and *which* can change with it (measured on `16a8247378` and
			// `908479200b` — see `bestGuideStop`'s note). The rule itself lives in `ramp.ts`, because
			// assembly owns no perceptual decision; what happens here is a second invocation of it on the
			// colours that will actually be drawn. Its result is an exact occupied triple, so the stop is
			// published directly: no second snap, and invariant 2 holds by construction.
			const chosen = bestGuideStop({
				inventory,
				path: samples,
				precision,
				background: { target: backgroundSnap.lab, color: background },
				surface: { target: surfaceLab, color: surface },
			})
			if (chosen !== null) {
				interiorStop = { color: colorFromRgb(chosen.rgb), position: chosen.position }
				residualExcursion = chosen.occupiedExcursion
				pathReport = { ...pathReport, published: chosen.pathExcursion }
			}
		}
	}

	// --- the published ramp ---------------------------------------------------------------------------
	//
	// Built before the overlay is read, not after, because decision 7's round-1 ruling ranks
	// foreground candidates by their minimum contrast **over this ramp**. Every colour in it is final
	// by this point: the ends are the snapped, collapse-resolved roles, and the interior stop has
	// already been re-earned. When no gradient is published the ramp is still the two ends — that is
	// the field a viewer sees, whether or not it is drawn as a ramp, and on a collapsed surface the
	// two ends are the same colour, which samples as a constant.
	const stops: GradientStop[] = [
		{ color: background, position: 0 },
		...(publishGradient && interiorStop
			? [{ color: interiorStop.color, position: interiorStop.position }]
			: []),
		{ color: surface, position: 1 },
	]

	// --- the overlay, against the field actually published ---------------------------------------------
	//
	// Decision 18(a)'s union, from this module's side: the accepted components that carry no field
	// role. See the header block "Which components are offered to the ink pool". `slice(...)` rather
	// than a filter over identities so the rule reads as what it is — the pool minus its first one or
	// two entries, in `FieldReading`'s own extensiveness order.
	// --- Arm A figure stage (milestone 2): families over the discovery raster's marks ----------------
	const readingD = rasterD === raster ? fieldComponents : (fit.noField ? fitFieldComponents(rasterD) : null)
	const overlayFitD = rasterD === raster
		? overlayFit
		: readingD !== null && readingD.components.length > 0 ? compositeFieldFit(readingD, rasterD, fitD) : fitD
	// Milestone 4: the pixel-population partition replaces the region-leader partition. The mark
	// read is still needed for the retreat and for the "regions" partition; it is skipped otherwise.
	const marks = FAMILY_PARTITION === "regions" || declaredRetreat ? readMarks(rasterD, overlayFitD, readingD) : null
	const families = FAMILY_PARTITION === "pixels"
		? buildFamiliesFromPixels(rasterD, overlayFitD, inventory)
		: FAMILY_PARTITION === "pigments"
			? await buildFamiliesFromPigments(imagePath, DISCOVERY_MAX_EDGE, inventory, rasterD, overlayFitD)
			: buildFamilies(marks!, rasterD, fitD, inventory)

	const assemble = (state: "as-decided" | "flat" | "surface-from-family" | "surface-collapsed", fgColor: PaletteColor, acColor: PaletteColor | null, surfaceOverride: PaletteColor | null = null) => {
		const stateSurface = state === "surface-collapsed" ? background : state === "surface-from-family" ? (surfaceOverride ?? background) : surface
		const stateGradient = state === "as-decided" && publishGradient && stateSurface.hex !== background.hex
		const stateStops: GradientStop[] = stateGradient ? stops : [{ color: background, position: 0 }, { color: stateSurface, position: 1 }]
		const ac = acColor === null || sameColor(fgColor, acColor) ? fgColor : acColor
		const palette: Palette = {
			contractVersion: CONTRACT_VERSION,
			roles: { background, surface: stateSurface, foreground: fgColor, accent: ac },
			gradient: stateGradient ? { stops: stateStops as unknown as [GradientStop, GradientStop, ...GradientStop[]] } : null,
			collapse: { surfaceCollapsed: stateSurface.hex === background.hex, accentCollapsed: ac.hex === fgColor.hex },
			escape: null,
			contrast,
			metadata: {
				algorithmVersion: ALGORITHM_VERSION,
				preprocessingVersion: PREPROCESSING_VERSION,
				inputContentHash: contentHash,
				sourceRendition: { path: imagePath, width: raster.width, height: raster.height, format: raster.format },
				processedSize: { width: raster.width, height: raster.height },
			},
		}
		return { palette, stops: stateStops }
	}
	const choice: FigureChoice = electFigure(families, contrast, assemble, surfaceCollapses, makeColourDensity(rasterD, overlayFitD))

	let foreground: PaletteColor
	let escape: NonSourceColorEscape | null = null
	let foregroundOffArtwork = false
	let accentCandidate: PaletteColor | null = null
	if (choice.foreground !== null) {
		foreground = choice.foreground.color
		accentCandidate = choice.accent?.color ?? null
	} else {
		const literal = escapeLiteralFor(background)
		foreground = literal
		if (presentInArtwork(inventory, literal)) {
			escape = null
		} else {
			escape = { role: "foreground", color: literal.hex }
			foregroundOffArtwork = true
		}
	}
	// The relaxation state the election settled on rewrites the field half, field first.
	const relaxedSurface = choice.state === "surface-collapsed" || choice.state === "escape"
		? background
		: choice.state === "surface-from-family" ? (choice.surface?.color ?? background) : surface
	const relaxedGradient = choice.state === "as-decided" && publishGradient && relaxedSurface.hex !== background.hex
	const relaxedStops: GradientStop[] = relaxedGradient ? stops : [{ color: background, position: 0 }, { color: relaxedSurface, position: 1 }]
	const accentCollapses = accentCandidate === null || sameColor(foreground, accentCandidate)
	const accent = accentCollapses ? foreground : accentCandidate
	const overlay = { assignment: null as any, componentCandidates: [] as any[], accentChromaOnly: false }

	const direction = relaxedGradient ? ramp.direction : null
	const geometry = direction === null
		? undefined
		: {
			kind: "linear" as const,
			angleDegrees: (Math.atan2(direction[1], direction[0]) * 180) / Math.PI,
		}

	const palette: Palette = {
		contractVersion: CONTRACT_VERSION,
		roles: { background, surface: relaxedSurface, foreground, accent },
		gradient: relaxedGradient
			? {
				stops: relaxedStops as unknown as [GradientStop, GradientStop, ...GradientStop[]],
				...(geometry ? { geometry } : {}),
			}
			: null,
		collapse: {
			// Measured on what was published, never asserted from upstream intent.
			surfaceCollapsed: relaxedSurface.hex === background.hex,
			accentCollapsed: accent.hex === foreground.hex,
		},
		escape,
		contrast,
		metadata: {
			algorithmVersion: ALGORITHM_VERSION,
			preprocessingVersion: PREPROCESSING_VERSION,
			inputContentHash: contentHash,
			sourceRendition: {
				path: imagePath,
				width: raster.width,
				height: raster.height,
				format: raster.format,
			},
			// Equal to the rendition's size, because §1 forbids resampling.
			processedSize: { width: raster.width, height: raster.height },
		},
	}

	const diagnostics: Diagnostics = {
		noField: fit.noField,
		inlierFraction: fit.inlierFraction,
		fieldExplainedFraction: fit.fieldExplainedFraction,
		// 0 also when the recursion never ran; `noField` is what tells the two zeros apart.
		fieldComponents: fieldComponents?.components.length ?? 0,
		retreat: declaredRetreat,
		residualScale: fit.residualScale,
		marginBars: fit.marginBars,
		orientationMargin: ramp.orientationMargin,
		gradient: palette.gradient !== null,
		excursionMax: ramp.excursionMax,
		thirdStopAccepted: interiorStop !== null,
		residualExcursion,
		// True on both routes to a published two-flat-colour reading: `readRamp`'s decision-5 fallback
		// (no polyline stayed on-artwork) and v0.5's two-component reading, which is where decision
		// 9's two-block rescue went. See the header for what this flag can and cannot distinguish.
		// A two-component reading that collapsed on the published colours was not a two-colour reading,
		// whatever it was upstream: this flag is measured on what came out, like the collapse flags.
		twoBlockFallback: (twoComponentReading && !surfaceCollapses) || ramp.twoBlockFallback,
		// The discriminator's reading of the ramp that was published — `null` when the straight chord
		// never left the artwork, so the question never arose.
		continuity,
		accentChromaOnly: accentCollapses ? false : overlay.accentChromaOnly,
		offArtwork: {
			background: backgroundSnap.offArtwork,
			surface: surfaceCollapses ? backgroundSnap.offArtwork : surfaceSnap.offArtwork,
			// An overlay representative is a source triple by construction; only a declared escape is
			// genuinely not in the artwork.
			foreground: foregroundOffArtwork,
			accent: accentCollapses ? foregroundOffArtwork : false,
		},
		escape: escape !== null,
		// Last, on the finished palette: the report is a reading of what was published, and it cannot
		// influence what was published because there is nothing left to influence.
		margins: reportMargins(palette, relaxedStops, contrast),
	}

	return {
		palette,
		diagnostics,
		retreat: { fired: declaredRetreat, candidates: retreatCandidates, choice: retreatChoice },
		figure: choice,
		pathExcursion: pathReport,
		assignment: overlay.assignment,
		componentCandidates: overlay.componentCandidates,
		fieldOrder: fit.order,
		fieldComponents,
		marks,
	}
}

/** The candidate the dev loop loads. */
export const paletteOf: CandidatePalette = async (imagePath) => (await analyzeImage(imagePath)).palette
