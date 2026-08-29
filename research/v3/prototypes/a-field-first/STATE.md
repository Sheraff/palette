# Arm A — field-first (merged) — state

**2026-08-29, milestone 1.** Design: `research/v3/phase-3/PROPOSAL_COMPARISON.md` §4 "Arm A".
Substrate: P5 v0.9.2 ported verbatim (`PROVENANCE.md`), `candidateId = a-field-first`.

## Pre-registration 1 — the ground test (written BEFORE running)

**Question.** Which rule for choosing the *ground* component (the field that supplies
background/surface) stops a depicted face, and a frame/bar, from taking the ground seat — without
disturbing grounds on ordinary covers?

**Rules compared**, all over the same P5 component reading (`fitFieldComponents`, accepted
components plus attempts that passed the *extensive* gate):

- **R0 — P5 baseline**: the most extensive accepted component (what v0.0 publishes).
- **R1 — reach × thickness** (unseeded §2.3): among components whose `thickness` (max Euclidean
  distance-to-complement of the largest 4-connected support ÷ image short side) ≥ **T = 1/8**,
  pick the greatest `reach` (fraction of image-border pixels covered by that support); require
  reach ≥ **0.05**; ties (within 0.02 reach) → thicker.
- **R2 — enclosure + girth** (field-and-marks step 3): `enclosure` = fraction of the pixels
  *outside* the component's claim that a 4-connected flood from the border, travelling only through
  non-claim pixels, cannot reach; `girth` = max distance-to-complement ÷ √(claim area). Among
  components with girth ≥ **G = 0.15** (a disc is 0.564, a thin frame → 0), pick the greatest
  enclosure; ties (within 0.05) → larger claim.

Both R1 and R2 are geometry on a *thresholded* support (the claim mask). They are not area
integrals; the reviews were right about that. `T`, `G`, the reach floor and the tie bands are
`[HELD]` for this experiment and appear nowhere in published code yet.

**Probe covers.**
- Face-as-field (reviewer notes, phase2-cal-020/026 and pair-023): `09/ab67616d0000b27300094a786a28459646be9b20`
  (beige face), `0f/ab67616d00001e02000f9ddb5dfe0c2590bed1b2` (pink face).
- Frame/bars: covers the oracle ladder labelled `thick_frame_or_bars` at high confidence
  (`data/devloop/sets/frame-probe.txt`; oracle labels are noisy — each is checked by eye in the
  result table via the picked colour).
- Control: `demo-20` (ordinary covers).

**Success reading, fixed now.** A rule "fixes" a face cover when the component it picks has a
seed colour outside the same-colour bar of the face colour R0 picks (i.e. it does not pick the
face); it "fixes" a frame cover when it picks a component whose support is *not* the border band.

**Branches.**
1. One rule fixes both faces and ≥ half the frame covers, changing ≤ 3 of 20 demo-20 grounds →
   adopt it for round 1.
2. Both rules fix the faces, neither fixes frames → adopt the one with fewer demo-20 changes;
   frames stay an open item, reported.
3. Neither rule fixes both faces → neither is adopted; round 1 ships with R0 and this experiment
   is reported as a negative result. The face-as-field class then has no structural answer in
   this arm, which is what P5 concluded.

Measured constants must not move after seeing data; if a bar is wrong, the experiment is re-run
under a new pre-registration, not edited.

## Results — pre-registration 1: branch 3, neither rule adopted

See `measurements/ground-test-1.md`. Summary: the beige-face cover has **no accepted field
component** in P5's reading — the face colour is published by the *retreat* path, so no ground rule
can reach it; the pre-registered gates (thickness ≥ 1/8, girth ≥ 0.15) refuse a ground on about
half of ordinary covers; where R1/R2 pick, they agree with P5 on all but one demo-20 cover; frames
are not separated by reach/enclosure/thickness at these bars. Round 1 ships with R0 (P5's
choice). Open: (a) the retreat path is where face-as-field lives on the known cover; (b) a
pre-registration 2 with corpus-anchored bars is admissible but not yet written.

## Milestone 1 measurements (v0.0 = P5 v0.9.2 verbatim)

- Cost (cold, per file, single image): 640² decode 74 ms / fit 51 / components 389 / marks 664;
  1500² 150 / 112 / 936 / 1220 ms; **3000² 365 / 214 / 4692 / 144 692 ms** — `readMarks` is
  superlinear and dominates; the whole palette at 3000² is 133 s. demo-20 (300²) median 635 ms
  under 14-way parallel devloop; coverage-set-1 median 1043 ms, p95 2533 ms.
- Crash sweep coverage-set-1: 220/220 decode-or-refuse correctly (2 refusals were missing image
  symlinks, fixed; re-sweep owed). Hard mode on 218: I3 fails on 2 covers (`…daddd528`,
  `…af8322f`), I4 on 1 (`…af8322f`, black on black); I2/I5 deferred (no source supplied to the
  scorer).
- Robustness: see `measurements/robustness-v0.0.json` when landed.

## Open items

- v0.0 hard-mode failures on coverage-set-1: 2 covers I3 (surface↔fg/accent not distinct), 1 cover
  I4 (black on black) — inherited from P5, to be fixed by the figure-stage rewrite.
- 3000² cost is 133 s (P5's `readMarks` at full resolution) — far outside any acceptable bracket;
  the figure stage must not run the mark read at native resolution on large covers, or must
  replace it.
- Robustness of the field pair: measurement in flight.
- Figure stage (families, span-or-mass eligibility, text-led ordering, relaxation ladder, user
  floors as re-pick) — not started; milestone 2.
