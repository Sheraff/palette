/**
 * Every constant this arm introduces on top of the ones it copied from Arm B (`arm-constants.ts`,
 * `constants.ts`). `CONVENTIONS.md`: no anonymous literal, every constant tagged.
 *
 * **This arm is a dev-time upper-bound experiment and nothing in it ships.** It reads labels the
 * runtime cannot have. Its constants are therefore not candidates for calibration; they exist so the
 * experiment is reproducible, and every one of them is `[UNCALIBRATED]`.
 */

/** What this candidate calls itself. `[UNCALIBRATED]` — a label. */
export const ALGORITHM_VERSION = "oracle-upper-bound-0.1.0"

/** `[INHERITED]` — `sharp` 0.33.5, native resolution, no resampling (`PHASE_0_DECISIONS.md` §1). */
export const PREPROCESSING_VERSION = "sharp-0.33.5/srgb/no-resample"

/** The dev-time SAM run this arm reads, relative to `research/v3`. `[INHERITED]` — the oracle's own output. */
export const MASK_RUN_PATH = "data/sam/sam-eval-142-v5-allnouns.jsonl"

/**
 * How little ground the mask cut-out may leave before the arm hands the subject back.
 *
 * `[UNCALIBRATED]` — a guard, not a threshold. A cover whose subject fills the frame has no field
 * *behind* the subject, and the contract still needs a background. Two levels: give the subject back
 * to the ground; then, if that is still not enough, read the whole image as ground. Both are
 * reported per cover so a palette produced under a relaxation is never mistaken for one produced
 * with a real ground.
 */
export const GROUND_MIN_FRACTION = 0.05

/**
 * The smallest colour cluster that becomes a pigment, as a fraction of the image.
 *
 * `[INHERITED]` — P2's reachability control floor (0.0005, `measurements/reachability.json` in Arm B
 * and P2's falsifier), the area below which the reviewer's endorsed colours were not looked for.
 */
export const MIN_PIGMENT_AREA_FRACTION = 0.0005

/**
 * How many pigments one concept group contributes, largest first.
 *
 * `[UNCALIBRATED] — a cost guard.* The seating enumerates fg × accent pairs, so the feasible set is
 * quadratic in the pigment count. Sixteen per group over six groups is ~96 pigments worst case,
 * ~9k pairs, which is nothing; a photographic ground can otherwise produce hundreds of bar-separated
 * clusters that no seat would ever reach.
 */
export const MAX_PIGMENTS_PER_GROUP = 16

/**
 * How many distinct triples of a cluster are passed to the representative-colour rule.
 *
 * `[UNCALIBRATED] — a cost guard.* The rule sums mass over every triple it is given; a photographic
 * ground has ~10^5 distinct triples and the 27-cell neighbourhood scan over all of them is the whole
 * cost of a run. The densest 20,000 carry the mode of any cluster that has one.
 */
export const MAX_CLOUD_COLORS = 20000

/**
 * Accent salience: a subject colour's claim is its area times its OKLab distance from the published
 * background, in bar units.
 *
 * `[UNCALIBRATED]` — the brief's "most salient distinct colour among subject masks", made
 * arithmetic. Area alone picks the biggest patch of skin; distance alone picks a stray pixel.
 */
export const ACCENT_SALIENCE_USES_AREA_TIMES_DISTANCE = true
