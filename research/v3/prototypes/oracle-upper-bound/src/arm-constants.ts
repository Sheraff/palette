// PROVENANCE: copied from Arm B worktree .worktrees/b-tree-first (branch proto3/b-tree-first, commit 8bd84622)
// source: research/v3/prototypes/b-tree-first/src/arm-constants.ts — verbatim unless an "O-EDIT" comment says otherwise.
/**
 * Every constant Arm B (tree-first) introduces, with its provenance tag. The P2 constants it
 * inherits stay in `constants.ts` (copied verbatim) and are imported from there.
 *
 * The proposal (`research/v3/phase-3/proposals/tree-first.md` §5) claims three human decisions:
 * (1) a shape is worth a decision when its contrast to its nearest retained ancestor exceeds the
 * same-colour bar; (2) the canvas is found by majority descent; (3) identity coverage outranks
 * presence outranks prominence, and ink outranks everything for the fg seat. Everything else here is
 * derived, inherited, or a cost guard, and says so.
 */

import { POOLED_SAME_COLOR_BAR } from "../../../src/contract/constants.ts"
import { FIELD_AREA_FRACTION } from "./constants.ts"

/** What this candidate calls itself. `[UNCALIBRATED]` — a label. */
export const ALGORITHM_VERSION = "b-tree-first-0.2.0"

/**
 * `[INHERITED]` — `sharp` 0.33.5, native resolution, no resampling (`PHASE_0_DECISIONS.md` §1).
 */
export const PREPROCESSING_VERSION = "sharp-0.33.5/srgb/no-resample"

/**
 * Majority fraction for canvas descent: descend into a child only when it holds strictly more than
 * this fraction of its parent's shape area.
 *
 * `[DERIVED]` — one half. Two children cannot both hold a majority, so descent never chooses between
 * siblings. Recorded as a **cliff** (build review §tree-first 4): a cover whose largest child sits
 * near one half of its parent flips the canvas under noise. Measured on coverage-set-1 in
 * `measurements/canvas-descent.json` (how many covers have a descent step within ±2% of the cut).
 */
export const CANVAS_MAJORITY_FRACTION = 0.5

/**
 * Absolute area sanity floor for the canvas: descent stops before a child smaller than this fraction
 * of the **image**.
 *
 * `[INHERITED]` — P2's `FIELD_AREA_FRACTION` (0.1, `[UNCALIBRATED]`, "fields are large areas"). The
 * build review asked for a floor or a justification for its absence; the floor is taken and its
 * bind rate is measured beside the cliff above. Without it a long chain of nested majorities (a
 * frame inside a frame inside a frame) could land the canvas on a detail.
 */
export const CANVAS_MIN_AREA_FRACTION = FIELD_AREA_FRACTION

/**
 * Descent into a majority child is allowed only when the child's bounding box touches **no** image
 * edge — the child is genuinely *inside* the parent, as a picture is inside a frame.
 *
 * `[DERIVED]` — zero constants; a boolean on the bbox. **Why it exists (B-EDIT to the proposal):** a
 * linear ramp is a chain of nested level sets each holding a majority of its parent, so unconditional
 * majority descent walks a gradient background to its far corner. A ramp's level set touches the
 * border; a framed picture does not. Cost: letterboxes (bars top and bottom, interior touching the
 * left and right edges) are **not** descended into — recorded in README as a known limit.
 */
export const CANVAS_DESCENT_REQUIRES_ENCLOSURE = true

/**
 * How close to the fitted field a pixel must sit to count as explained by it, in OKLab.
 *
 * `[INHERITED]` — P5 `EXPLAINED_RADIUS` = 4 × `POOLED_SAME_COLOR_BAR`, the absolute-form detector
 * (`GRAFT_INVENTORY` row 6). This is a **global** radius on residuals, not a per-pair judgement, which
 * is the one use the contract reserves the pooled bar for. Not per-pair, never a bar between two
 * published colours.
 */
export const EXPLAINED_RADIUS = 4 * POOLED_SAME_COLOR_BAR

/**
 * `flat | two-block | ramp`: the canvas is *explained* when at least this fraction of its pixels sit
 * within `EXPLAINED_RADIUS` of the fitted surface.
 *
 * `[INHERITED]` — P5 `NO_FIELD_EXPLAINED_FRACTION` = 0.5 (`[UNCALIBRATED]`, "at least half").
 */
export const EXPLAINED_FRACTION_MIN = 0.5

/**
 * Ramp continuity: the ramp is continuous (not two blocks) when at least this fraction of the field
 * mass projecting inside the chord lies in its middle third.
 *
 * `[INHERITED]` — P5 `CONTINUOUS_MIDDLE_BAND_MASS` = 1/6 (`[UNCALIBRATED]`, half the uniform
 * expectation; two single-cover anchors 0.0446 / 0.2982). Same rule, same value, same caveat.
 */
export const CONTINUOUS_MIDDLE_BAND_MASS = 1 / 6

/** `[INHERITED]` — P5's chord middle third. */
export const CONTINUITY_BAND_LOW = 1 / 3
export const CONTINUITY_BAND_HIGH = 2 / 3

/**
 * Ramp ends are read from the field mass in the lowest and highest `t` bands of this mass fraction.
 *
 * `[INHERITED]` — P5's 2%/98% endpoint quantiles (`ENDPOINT_QUANTILE_LOW/HIGH`), which the field
 * guide §6 argues is the pool fix for "endpoints systematically too narrow". The band's representative
 * is P2's bar-density rule over the exact triples in the band.
 */
export const RAMP_END_MASS_FRACTION = 0.02

/**
 * Minimum solve sample for the robust affine fit. `[HELD]` — P5 `MIN_SOLVE_SAMPLES` (10^5).
 */
export const FIT_MIN_SOLVE_SAMPLES = 100_000

/** `[INHERITED]` — Tukey biweight 95%-efficiency cut and MAD→σ constant, via P5. */
export const TUKEY_CUT_SIGMAS = 4.685
export const MAD_TO_SIGMA = 1.4826

/** `[HELD]` — P5: IRLS iteration cap and convergence test. Cost, not verdicts. */
export const MAX_IRLS_ITERATIONS = 12
export const COEFFICIENT_CONVERGENCE = 1e-4

/** `[UNCALIBRATED]` — P5's numerical σ̂ floor; cannot bind on real imagery. */
export const RESIDUAL_SCALE_FLOOR = 1e-6

/**
 * Cost guard: how many patches (largest first, by area) get an exact distance transform for
 * thinness/ink and stroke width.
 *
 * `[UNCALIBRATED]` — a cost guard, not a perceptual claim. Everything below the cut carries
 * `thinness = 0` (treated as a blob), which can only **demote** it on T5 and exclude it from text
 * rows; it stays eligible for every seat. 4096 exceeds every patch count seen on demo-20 at 300².
 */
export const PATCH_DISTANCE_TRANSFORM_LIMIT = 4096

/**
 * Cost guard: total bounding-box pixels the distance transforms may visit, as a multiple of the
 * image's pixel count. A thin band across the image has a small area and an image-sized box; without
 * this a 1280² cover spent 31 s here. `[UNCALIBRATED]` — a cost guard; a patch skipped by it carries
 * `thinness = 0` and no stroke width (the same consequence as the count limit).
 */
export const PATCH_DISTANCE_TRANSFORM_BUDGET = 8

/**
 * Cost guard on pigment linkage: the number of patch pairs considered is bounded by bucketing patch
 * representatives on an OKLab grid at the largest regional bar; only pairs in adjacent cells are
 * candidates. Exact: no pair that could be within any regional bar is missed (27-cell neighbourhood
 * at the loosest bar). `[DERIVED]`.
 */
export const PIGMENT_GRID_CELL_IS_LARGEST_BAR = true

/**
 * **Bounded discovery.** Structure (trees, retention, patches, pigments, canvas, field, marks,
 * seating) is read from a copy whose long edge is at most this many pixels; every published colour
 * is then snapped to the exact native pixels that map onto its pigment, and validation runs on the
 * native raster. `[MEASURED]` — the native three-lane tree at 3000² did not complete in 62 minutes
 * at 14.7 GB (`measurements/cost-3000.txt`); the population lost against the native build is
 * measured in `measurements/discovery-loss.json` for 640 and 1024. Override for measurement with
 * `B_DISCOVERY_MAX_EDGE`.
 */
export const DISCOVERY_MAX_EDGE = Number(process.env.B_DISCOVERY_MAX_EDGE ?? 1024)

/**
 * **Surface from the second canvas pigment (flat pair).** When the field form reads `flat`, seat
 * the largest *other* canvas pigment as the surface — a flat two-colour field — before collapsing
 * the surface, provided it owns at least `SURFACE_SECOND_PIGMENT_MIN_AREA` of the image and is
 * distinct from the background above the bar. Motivated by cal-030: all six unacceptable covers
 * were surface-collapsed flats; the strong was the two-block. Flag defaults OFF until the census
 * bar is pre-registered (`STATE.md`, "surface census"); OFF is byte-identical to `0.1.0-m1`.
 * `[UNCALIBRATED]` both — the minimum area is set from the coverage-set-1 census distribution.
 */
export const SURFACE_FROM_SECOND_PIGMENT = process.env.B_SURFACE_SECOND === undefined ? false : process.env.B_SURFACE_SECOND === "1"
export const SURFACE_SECOND_PIGMENT_MIN_AREA = Number(process.env.B_SURFACE_MIN_AREA ?? 0.02)
