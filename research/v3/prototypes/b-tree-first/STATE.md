# Arm B — tree-first — STATE

**Milestone 1, 2026-08-29.** Design: `research/v3/phase-3/proposals/tree-first.md` with the fixes
in `PROPOSAL_COMPARISON.md` §4 "Arm B". Operational contract: `../../phase-3/ARM_ORCHESTRATOR_BRIEF.md`.

## Pre-registrations (written before the runs; bars do not move after data)

### F1 — pigment-set churn under ±1-LSB dither (proposal §8 falsifier 1)

- **Instrument:** `tools/churn.ts` over the robustness harness's perturbation set
  (`data/robustness/perturbation-set-1.json`, 100 covers, `dither-lsb1` arm, both sides
  materialised by the harness's own `materializeArm`).
- **Statistic:** a cover *churns* when, matching the two pigment sets greedily by nearest OKLab
  distance under the pair's regional bar, any pigment of area ≥ `FIELD_AREA_FRACTION` (0.1) on
  either side is unmatched. Diagnostic (not the bar): matched pigment-area fraction < 0.95; canvas
  node bbox changed.
- **Bar:** churn on **> 10% of covers** ⇒ the persistence-at-the-bar claim (§2.3, §4.1) is false —
  **wrong, not under-built** (the cut is the contract's ruler, not a parameter). Below the bar:
  the substrate claim stands for pigments; the seating's stability is a separate question measured
  by the harness.
- **Branches:** fired → report `MECHANISM-FALSIFIED` for the substrate claim, keep the arm only if
  the main orchestrator wants the seating measured on a different substrate; not fired → proceed to
  the harness and the shared-draw round.

### F2 — endorsed-colour reachability under persistence retention

- **Instrument:** P2's reachability falsifier (`.worktrees/p2-tree/.../falsifier/run.ts`) run
  unchanged on this arm's node dump (`tools/dump-nodes.ts`: nodes = pigments), over P2's
  `endorsed-173` list, `--area-floor 0.0005` so the control set equals P2's.
- **Reference:** P2 merged pool 91.9% reachable / 1.7% falsifier (unreachable from nodes while
  reachable from control).
- **Bar (from P2's pre-registration, adopted verbatim):** falsifier share > 25% ⇒ the retention
  loses what the reviewer endorses. **Reporting rule:** any material drop against P2's 91.9% is a
  finding to report, not to tune away.

## What is built (milestone 1)

Decode → three trees of shapes (P2's `tree.ts`, verbatim) → persistence retention (contrast to the
nearest retained ancestor ≥ the pair's bar; no area term) → per-lane patches → pigments
(sorted-edge, leader-anchored linkage over distinct triples; one pixel one pigment) → canvas by
majority descent (with an enclosure rule and a 0.1 area floor, both recorded) → field form on the
canvas by a robust affine fit (flat / two-block / ramp; two-block requires two extensive pigments
and a failed or bimodal surface) → marks as chain-collapsed tree shapes with P2's text detector →
seating T1–T6 over the contract-feasible set with relaxation ramp → two-block → flat → accent
collapse → escape → P2 guide stop → hard-mode validation with source support.

## Deviations from the proposal, all recorded in code comments

1. Persistence is accumulated to the nearest **retained ancestor**, not the parent (a parent-only
   rule retains almost nothing on a tree that names every level).
2. Pigment linkage is sorted-edge + leader-anchored over distinct triples, not leader linkage in
   evidence order (build review §1); diameter ≤ 2 bars.
3. `ink` thinness is `1 − min(1, 2·inradius/√area)` (strokes high, discs 0) — the inverted formula
   is fixed.
4. Majority descent descends only into a child whose bbox touches **no** image edge, and never
   below 0.1 of the image. Without the enclosure rule a linear ramp (nested majority level sets)
   is walked to its corner. Letterboxes are therefore not descended into (known limit).
5. Marks are P2's chain-collapsed **shapes**, not own-pixel patches, because near-black glyphs
   fragment into hundreds of bar-clearing cells (the near-black bar mis-calibration); the text
   detector's row clusters are single-linkage at the bar over component reprs (P2's `clusterByBar`).
6. Unary contrast feasibility uses a 64-sample coarse scan and falls back to the contract's full
   scan within ±1 raw unit of the floor (cost only).
7. Interior-first eligibility: pigments with an interior pixel are seated first; boundary-only
   pigments are admitted only when nothing else is feasible (P2's antialias rule as a level).

## Measurements so far (demo-20 unless stated; `measurements/`)

- demo-20: 20/20 hard-mode violation-free (with source support), 0 errors; forms 10 flat /
  6 ramp / 4 two-block; text groups found on 20/20 (watch: over-firing?); decidedBy T4 6 / T5 8 /
  T6 6 — T3 never decides, as the build review predicted; canvas descended on 1/20.
- The reviewer's black-title cover (`…d859a69094`): fg `#070506` (artwork ink), bg `#fdfdfd`,
  ramp to `#adadad`.
- Cost (single process, otherwise idle machine): 300² median 1.47 s; 1280² 10.2 s (trees 2.0 s,
  patches 3.1 s, pigments 1.0 s, marks/text 3.2 s). 3000²: see `measurements/cost.md`.
- Coverage-set-1 crash sweep: see `measurements/cost.md` (re-run after the marks rewrite).

## Open items (first)

- 3000² cost is in the "needs justification" bracket; the mitigation (tree on a bounded copy for
  discovery only) is designed, not built.
- T3 near-inert once the field pair is fixed (measured); the accent seat is decided by T4/T5/T6.
- Text groups on 20/20 demo covers needs a precision check against P2's 16/20.
- Two-block vs figure-on-field distinction rests on `FIELD_AREA_FRACTION` (0.1, `[UNCALIBRATED]`).
- F1 and F2 results: below, once run.

## Results landed by the milestone-1 report (2026-08-29, evening)

- **F1 pigment churn (partial, n=34 of 100, run still going, resumable):** 1/34 covers churned
  (2.9%) against the 10% bar; matched-area < 0.95 on 6/34 (diagnostic); canvas node bbox moved
  0/34. Not fired at n=34; final n=100 in `measurements/churn-dither.json` when it lands.
- **F2 reachability (partial, 79 of 173 endorsed artworks, dump still going):** 629/639 endorsed
  slots reachable from pigments = **98.4%** [97.1–99.1] vs P2's 91.9%; falsifier rate 0/639;
  control at the same 0.0005 floor 48.8%. NOT FALSIFIED. `measurements/reachability-partial.json`.
- **3000² native: NOT COMPLETED** — killed after 62 min wall at 14.7 GB RSS (the build review's
  60–90 s was optimistic by ~50×). Datum in `measurements/cost-3000.txt`. **Mitigation built:**
  bounded discovery (`DISCOVERY_MAX_EDGE`, default 1024): structure on a ≤N-px copy, every
  published colour snapped to the exact native pixels mapping onto its pigment, validation on the
  native raster. Smoke test at 640 on the 1280² cover: bg/sf/fg identical to native, accent
  differs (`#7a563c` vs `#120f16`), 0 violations. Population-loss measurement (native vs 640 vs
  1024, four ≥1000-px covers) and the 3000² cover at 1024 are running detached →
  `measurements/discovery-loss.json`, `cost-3000-at-1024.json`.
- Tree tests (P2's brute-force / reconstruction / determinism): 6/6 pass on the copied tree.
- Demo-20 palettes byte-identical before/after every cost refactor (sweep diff 0).

## Update at REVIEW-READY (2026-08-29, late)

- **Discovery edge = 1024** (`measurements/discovery-loss.json`, 4 covers ≥1000 px): pigments kept
  vs native 85% / 96% / 84% / 69% at 1024, 70% / 83% / 69% / 44% at 640; field roles and form
  identical to native on all four at both edges; figure roles differ only in near-black shades.
  3000² completes at 1024: 182 s under load, 0 violations (`cost-3000-at-1024.json`) — marks
  stage 175 s, next profiling target.
- **F2 reachability, 148/173 artworks** (25 `images/*` covers were unlinked at dump time; dump
  resumed): 1185/1204 = **98.4%** [97.5–99.0]; falsifier 0/1204; NOT FALSIFIED.
- **F1 churn, n=79/100:** 5/79 = 6.3% churned (correction: an earlier line here said 1/79 from n=34); matched-area <0.95 on 17/79; canvas bbox moved 0/79; not fired (bar 10%). Final in `churn-dither.json`.
- Robustness harness: first run OOM'd (a module-level colour cache across ~1,200 covers — removed,
  memoization only); re-running with 8 GB heap.
- **Round 1 staged** on the shared list at `bc5ce47e`: `review-rounds/round-1/` (items.json,
  render-data.json, ROUND.md, STAGING.md ALL CHECKS PASSED). Not tuned on the list.
- **Finding from the round diagnostics (design defect, milestone 2):** majority descent walked
  101 and 103 steps on two covers into nested enclosed shapes — the enclosure rule lets a figure
  region qualify as "a picture inside a frame". Fix to design and measure on other covers.
- T2 licensing is too broad (every figure pigment whose cluster has a text group); T3 never
  decides; T6 decided 4/8 round covers — the seating's residual is the near-black twin seats.

## Pre-registration F3 — majority-descent runaway fix (written before the fix is built)

- **Defect:** on two round-1 covers descent walked 101/103 steps through nested enclosed shapes
  (a soft-shaded figure region qualifies as "a picture inside a frame" at every level).
- **Fix under test:** descend into a majority child only while the *current* node's **own pixels**
  cover less than `FIELD_AREA_FRACTION` (0.1) of the image — a frame is a thin ring of own
  pixels; a ground is not. Zero new constants; the enclosure rule and the 0.1 floor stay.
- **Probes (outside the round list):** Arm A's frame set (`ground-test-1`: 6 thick-frame + 2
  thin-border covers) and coverage-set-1. Both face covers are *in* the round list, so they are
  checked post hoc and reported, never used for design.
- **"Stop" means:** the canvas node's own pixels ≥ 0.1 of the image, and the descent took ≤ 2
  steps. **Bar:** on the thick-frame covers the fixed descent stops at the interior of the frame
  (canvas ≠ root) on ≥ 4/6; on coverage-set-1 no cover descends more than 3 steps; demo-20
  palettes unchanged except where descent previously ran > 3 steps.

## Finals and the cal-028 decode (2026-08-29, night)

- **F1 pigment churn, n=100:** 5/100 = **5.0%** churned (bar 10%) — **not fired**; matched-area
  <0.95 on 26/100 (diagnostic); canvas bbox moved 0/100. `measurements/churn-dither.json`.
- **F2 reachability, 173/173 artworks, 1397 slots:** **1371/1397 = 98.1%** vs P2's 91.9%; falsifier
  0/1397; NOT FALSIFIED. `measurements/reachability.json`.
- **F3 descent fix (pre-registered above):** rule built (descend only while the current node's
  retained patch owns < 0.1 of the image). **Runaway removed:** the demo-20 runaway cover 23→0
  steps, all other demo-20 palettes byte-identical; frame set 0 steps on 8/8. **Frame bar
  FAILED:** the fixed descent stops at the interior of a thick frame on **0/6** (it never
  descends: a thick frame's own patch is itself ≥ 0.1, a thin frame's majority child is not
  enclosed). Frames stay a known-unhandled class, as Arm A also measured. Post hoc on the two
  round face covers (reported, not designed on): item 1 now publishes the blue frame `#00bdfd`
  as background (the face is gone, the frame is not the ground either); item 7 `#000000`.
- **cal-028 decoded** (`review-rounds/round-1/VERDICTS.md`): 0 strong / 3 acceptable / 2 weak /
  3 unacceptable, **no notes**. Items 1 and 7 unacceptable match the pre-registered descent
  branch; item 8 unacceptable and item 3 weak match the near-black twin branch — hypotheses, not
  observations, since nothing was written.
- **Marks stage profiled** at 3000²@1024: 150 of 182 s were pairwise mark clustering in dense
  near-black buckets; clustering now runs over distinct triples (rule unchanged). Re-timing in
  `cost-3000-at-1024.v2.json`.
- Robustness harness: still running (600 trials, 8 GB heap); per-arm/per-role move rates land
  in `measurements/robustness/` when it finishes.
- **3000² @1024 re-timed after the marks fix: 8.3 s** (trees 2.2, patches 1.6, marks 2.2, validate 1.2), palette identical, 0 violations (`cost-3000-at-1024.v2.json`). Was 182 s.

## What a frame IS in this tree (written before any frame mechanism; census in `measurements/frame-census.jsonl`)

A frame is the shape the descent already sees and refuses: the **root's retained patch** (the
border-level pixels and everything within a bar of them up the chain) is a **thin ring** — it
touches all four image edges and owns less than `FIELD_AREA_FRACTION` (0.1) of the image — and
the root's **largest child** holds a majority of the image and is **enclosed** (its bounding box
touches no edge). Letterboxes (bars top and bottom only) are *not* this shape: their interior
touches two edges. The census tool counts, per coverage-set-1 cover, the root patch's own share,
which edges it touches, the largest child's share and enclosure, and whether the descent stopped
on `groundBound` / `enclosureBound`. Arm A's negative result stands as context: thickness /
reach / enclosure+girth over P5's component masks separated neither faces nor frames. The count
comes first; a mechanism only if the shape is common enough to be worth one.

- **T2 narrowed** (milestone 2): licensed foreground pigments = pigments of the text groups'
  coherent member components, not every mark sharing the cluster colour. Demo-20: licensed
  pigments per cover fell ~10× (e.g. 408→12, 736→120); foreground changed on 10/20; the
  black-title cover still publishes `#070506`; 20/20 violation-free.

## Frame census result (2026-08-29, `measurements/frame-census.jsonl`, `.frames8.jsonl`)

- **coverage-set-1 (220, 0 errors): 0 covers match the written frame shape.** Components of the
  definition separately: root patch is a thin ring touching all four edges on 107/220 (the border
  level band is thin on half of all covers — median root-patch share 0.054, so "thin ring" is not
  a frame signature at all); largest child holds a majority on 154/220 but is *enclosed* on only
  5/220.
- **On Arm A's 8 known frames the definition matches 0/8.** The two thick frames are the root
  patch itself at 0.45–0.52 of the image (not thin) with an enclosed *minority* child (0.28,
  0.33 — the interior is several children); the five thin-frame covers have a majority child at
  0.87–0.99 that is *not* enclosed (its bbox reaches the edges); one letterbox touches two edges.
- **Conclusion (census before mechanism):** "a thin ring with one enclosed majority child" is not
  what a frame is in this tree. A frame is a root patch (thick or thin) whose *interior is the
  union of several children*, enclosed as a union. No mechanism is built; the class stays
  unhandled and the definition to test next is the union reading, which needs a different
  census (union bbox of all non-root-patch pixels).
- **F3 part 2 (coverage-set-1, no cover > 3 steps): FAILED on 1/220** — `12/…378a6071`
  descended 27 steps (root patch share 0.025); 219/220 descend ≤ 1 step. The runaway class is
  reduced from "any nested shading" to one cover; that cover is the next F3 probe.

## Coverage-set-1 sweep (220 covers, code as of `cccbc1df` = pre-F3 descent; `measurements/coverage-set-1.sweep.jsonl`)

- 220/220 ran, 0 errors; hard-mode with source support **219/220** pass. The one violation
  (`I3.collapse-not-sanctioned`, `21bebfd3…`: fg `#050500` / accent `#040600`) was native
  snapping moving two seats distinct at discovery to within the bar. Fixed: after snapping, a
  pair inside the bar (or the fg↔accent separation) publishes as the sanctioned collapse,
  declared — the contract's only legal answer. Re-run: accent collapsed, 0 violations.
- Forms 157 flat / 32 two-block / 31 ramp; surface collapsed on 161/220; accent on 2/220.
- decidedBy: T6 113 / T5 83 / T4 24 / T3 0 / T2 0 — **the packed-RGB tie-break decides the
  majority of covers**, i.e. the seating's tests are indifferent on most of the corpus. This is
  the arm's central open finding for the design (T3 inert, T4/T5 tie often).
- Descent runaways before F3: 5/220 (steps 227, 103, 101, 43, 27); after F3 (census): 1/220.
- Cost under load: median 6.4 s, p90 22.9 s, max 85 s per cover (mixed 300–1500 px, contention).

## Correction of record (2026-08-29, main-tier finding) — version string

`algorithmVersion` / `variantId` stayed `b-tree-first-0.1.0-m1` from `bc5ce47e` (round 1) to
`ca6f84a3` (round 2) while the F3 descent fix, the marks clustering change (rule-identical but
shipped in the same span) and the post-snap collapse guard changed published palettes on the
returning covers. Wrong: the version string must change whenever published output can change.
From here every commit that can alter a palette bumps `ALGORITHM_VERSION`; the round-2 payload's
fingerprint is only identifiable by its `gitCommit` (`ca6f84a3`). Next version: `0.2.0`.

## cal-030 item 8 — Phase 3's first strong: how it was seated

`21bebfd3…` (1500², discovery at 1024): field form **two-block** from the canvas's two extensive
pigments (yellow `#f6e928` 0.69 explained, pink `#ed6094`), gradient none; figure seats decided at
**T4 (min persistence)** among the feasible pairs after T1 (both figure), T2 (no text group
licensed the candidates), T3 (tie at 4 distinct pigments); the accent then collapsed onto the
foreground by the post-snap I3 guard (native snap put the accent inside the fg's bar). So the
strong palette is: two-block field pair + T4-chosen ink + a contract-forced accent collapse.

## Pre-registration F4 — flat-pair surface seat (written before the flag-ON run)

- **Census (coverage-set-1, 149/220 at the time of writing, `measurements/surface-census.jsonl`):**
  107/149 covers are surface-collapsed flats; of those, a second canvas pigment (majority of its
  pixels inside the canvas) with area ≥ 0.02 of the image exists on **101/107**, ≥ 0.05 on 58/107,
  ≥ 0.10 on 3/107. Second-pigment area quartiles 0.040 / 0.055 / 0.074.
- **Constant:** `SURFACE_SECOND_PIGMENT_MIN_AREA = 0.02` — the level at which "real support" is
  nearly always present; chosen from the census, not from any round cover. `[MEASURED]` for the
  count it produces, `[UNCALIBRATED]` for the reviewer's view of it.
- **Bar (flag ON vs OFF, coverage-set-1):** surface collapses fall from 161/220 to **≤ 20/220**;
  hard-mode with source support stays 220/220; every change is confined to the surface seat and
  the seats that depend on it (fg/accent feasibility against the new pair); demo-20 palettes
  differ from flag-OFF only on surface-collapsed covers. **Robustness:** bg/sf move rates under
  the flag not worse than flag-OFF by more than the harness's own reviewed-vs-unseen spread — to
  be read once both harness runs exist; until then the flag ships ON with that number owed.
- **Byte-identity:** flag OFF = `0.1.0-m1` output (verified on demo-20: 0 changed).
