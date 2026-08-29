/**
 * Arm C constants — every one with a provenance tag (`CONVENTIONS.md`).
 *
 * Design: `research/v3/phase-3/proposals/ranks-new-substrate.md`, amended by
 * `PROPOSAL_COMPARISON.md` §4 "Arm C" and the two reviews. Nothing here is a finding; the
 * `[UNCALIBRATED]` values are declared operating points so the candidate runs, each with the plan
 * that anchors it.
 */

export const CANDIDATE_ID = "c-ranks-substrate-0.1.0"

/** [UNCALIBRATED] — a label; the devloop cache keys on measured source hashes. */
export const ALGORITHM_VERSION = "c-ranks-substrate-0.1.0"

/** [INHERITED] — sharp 0.33.5 per `CONVENTIONS.md`; no resampling (`PHASE_0_DECISIONS.md` §1); alpha excluded, never matted (P3's rule, kept). */
export const PREPROCESSING_VERSION = "sharp-0.33.5/srgb/no-resample/alpha-excluded"

// ---------------------------------------------------------------------------------------------
// The octave ladder (proposal §S3)
// ---------------------------------------------------------------------------------------------

/**
 * Number of octaves. [UNCALIBRATED] — 7 octaves from `LADDER_FINEST_FRACTION` to
 * `LADDER_COARSEST_FRACTION` of the long edge at base 2; one sample per doubling. Fewer octaves
 * blur the ink/field distinction; more cost time, not answers (proposal §5 row 4).
 */
export const LADDER_OCTAVES = 7

/**
 * σ of the finest octave as a fraction of the long edge. [UNCALIBRATED] — "the finest stroke worth
 * calling a mark at any resolution" (proposal §5 row 2). At 300 px this is 0.59 px, floored by
 * `MIN_BLUR_SIGMA`.
 */
export const LADDER_FINEST_FRACTION = 1 / 512

/**
 * σ of the coarsest octave as a fraction of the long edge. [UNCALIBRATED] — "the scale at which
 * surround becomes the picture" (proposal §5 row 3). Too coarse: faces read as ground; too fine: the
 * fg/bg polarity blurs.
 */
export const LADDER_COARSEST_FRACTION = 1 / 8

/**
 * Box passes realising one Gaussian blur. [INHERITED] — P6 `substrate/constants.ts`
 * `GAUSSIAN_BOX_PASSES = 3` (Kovesi 2010), measured there to realise σ within ~0.17 px.
 */
export const GAUSSIAN_BOX_PASSES = 3

/** Below this σ a blur is the identity. [INHERITED] — P6 `MIN_BLUR_SIGMA = 0.5`. */
export const MIN_BLUR_SIGMA = 0.5

/**
 * κ — the bar softness: agreement at an octave is `1 − s/(κ·bar)`, clamped to [0, 1].
 * [UNCALIBRATED] — 2: one bar is "the same colour", two bars is "certainly different" (proposal §5
 * row 1). Visible in E's dynamic range on the corpus; anchor plan is a harness sweep.
 */
export const KAPPA = 2

// ---------------------------------------------------------------------------------------------
// The field fit (proposal §S4; P5's robust affine fit, re-implemented)
// ---------------------------------------------------------------------------------------------

/** [INHERITED] — Tukey biweight tuning constant, 95% Gaussian efficiency (statistics literature; P5 used the same). */
export const TUKEY_C = 4.685

/** [INHERITED] — MAD-to-σ consistency constant for a normal distribution. */
export const MAD_SCALE = 1.4826

/** [UNCALIBRATED] — IRLS iteration cap; P5 measured 12 inert at its defaults. */
export const IRLS_ITERATIONS = 12

/**
 * Target size of the deterministic stratified lattice the fit solves on. [UNCALIBRATED] — a cost
 * bound, not a decision: weights, residuals and every published quantity are recomputed at full
 * resolution against the converged model. P5 used ≥100k.
 */
export const FIT_SAMPLE_TARGET = 120_000

// ---------------------------------------------------------------------------------------------
// Ground band and field ends (proposal §S5–§S6)
// ---------------------------------------------------------------------------------------------

/**
 * τ_ground — the ground band is the top quantile window of Γ = E·w·g. [UNCALIBRATED] — 0.25,
 * P3's trimmed-rank quantile (`FIELD_DEPTH_QUANTILE = 0.75`); anchor by robustness-harness sweep.
 * **This is an eligibility gate on the two field seats** (build review): background and surface
 * are drawn from this quartile only.
 */
export const GROUND_QUANTILE = 0.25

/**
 * τ_end — each ramp end is the cascade pixel of this fraction of the ground band at the low / high
 * end of t. [UNCALIBRATED] — 0.2 of the band; must be wide enough for a stable median (proposal §5
 * row 6; the field guide's "endpoints too narrow" defect is the failure direction).
 */
export const END_WINDOW_FRACTION = 0.2

/**
 * Below this explained fraction the fit is not the ground and the band is read off extent alone
 * (Γ = E·w) — the **no-field regime**, flagged in the intermediates, never silent. [INHERITED] —
 * P5's `NO_FIELD_EXPLAINED_FRACTION = 0.5` (`[MEASURED]` there; the absolute-form detector that
 * split block covers from photographs, both paths judge-graded).
 */
export const NO_FIELD_EXPLAINED_FRACTION = 0.5

/** Samples along the A→B segment for the support profile. [UNCALIBRATED] — a resolution, 9. */
export const RAMP_SUPPORT_SAMPLES = 9

/**
 * ρ* — the gradient boolean's one threshold: `min support / median support` along the A→B segment
 * must exceed it for the ramp to be published.
 *
 * [MEASURED] [n=5] — `tools/rho-probe.ts`, 2026-08-29, on the Phase 2 covers whose flat/gradient
 * status the reviewer stated in a note (never on a round list). Flat by the reviewer's note
 * (cal-017 `ddd8a0e7…`, pair-019 `…76a6b67d`, pair-023 `…5a15a23d`, pair-023 `…a3783eee`): ρ =
 * 0.000, 0.000, **0.475**, 0.118. Gradient by the reviewer's note (pair-024 `…9021f65e` "should be
 * a gradient"): ρ = **0.804**. (cal-025 `…7f9c0779`, "a better version … to make a gradient with the
 * background", measured 0.101 — a suggestion about a different surface pick, not a datum about this
 * segment, and excluded.) Bracket **(0.475, 0.804)**; 0.6 is the two-decimal value clearing the flat
 * side by more than the dither-scale jitter of ρ and is not the midpoint of anything. One side has
 * n = 1. Re-measure when a round adds gradient verdicts.
 */
export const GRADIENT_SUPPORT_RATIO = 0.6

// ---------------------------------------------------------------------------------------------
// Figure roles (proposal §S7–§S8)
// ---------------------------------------------------------------------------------------------

/**
 * τ — the trim level: each ink window is this fraction of the ordering. [INHERITED] — P3's
 * `TRIM_LEVEL = 0.05` (itself `[UNCALIBRATED]`). Windows are stepped down the whole ordering
 * (`1/τ` of them), so there is no candidate wall — the review's K=8 objection is answered by walking
 * every window.
 */
export const TRIM_LEVEL = 0.05

/**
 * Accent semiorder resolution, in ruler multiples: two accent candidates whose separation keys
 * differ by less than this are indifferent and the higher ink rank wins. [UNCALIBRATED] — 1 (one
 * same-colour bar); the exchange rate between margin and identity is the calibrated ruler itself.
 */
export const ACCENT_INDIFFERENCE_RULER_UNITS = 1
