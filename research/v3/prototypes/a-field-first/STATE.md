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

## Pre-registration 2 — the no-field retreat by geometry (written BEFORE the run)

**Question.** When the fit accepts no field component (P5's retreat), can the ground be chosen among
the fit's *rejected* structure by geometry instead of mass, so that a depicted face no longer takes
the background on the beige-face cover, and a thin frame never does?

**Rule RG** (`src/retreat.ts`, bars `[HELD]`): candidates = extensive-but-unaccepted component
attempts + the mark reader's large unexplained regions, all on the discovery raster (long edge ≤
640). Drop supports with thickness < 0.03 × short side. If any remaining support covers ≥ 10% of
the image border, pick the greatest border reach; otherwise pick the largest area. Colour = the
support's representative looked up in the full-resolution inventory (exact triple, else snapped).
Fallback when nothing qualifies: P5's mass retreat. **Baseline R0** = P5's mass retreat.

**Probes.** The two face covers (`…46be9b20` — the retreat fires here; `…90bed1b2` — it does not,
control); the 8 frame-probe covers; every demo-20 and coverage-set-1 cover on which the retreat
fires (counted).

**Success reading, fixed now.** On `…46be9b20`: RG publishes a background that is not the face beige
(`#fae8d0` family) and not the thin blue frame band. On frame covers where the retreat fires: the
published background is not the frame band (thickness < 0.03). On the rest of the retreat set:
count how many backgrounds change from R0, listed by colour, no bar.

**Branches.** (1) Beige face fixed, no frame band published → RG ships (`RETREAT_BY_GEOMETRY =
true`). (2) Beige face fixed but a frame band is published somewhere → RG ships with the frame
case recorded as an open defect (it is P5's defect too). (3) Beige face not fixed → RG does not
ship; the retreat stays mass-based and this is a negative result.

## Results — pre-registration 2: branch 1 on the letter, with a caveat that renames the rule

See `measurements/retreat-test-1.md`. The retreat fired on 20/250 covers; on the beige-face cover
the background moved from the face (`#fae8d0`) to the glowing ground (`#8d8cc8`) and the thin blue
frame was excluded by the thickness gate. **But** in 19/20 rows the chosen support is the whole
unexplained remainder of the image (reach ≈ 1, area ≈ 1), so the reach rule discriminated nothing;
what changed the answer is reading the colour of *everything the fit rejected minus the component
attempts and thin bands*, instead of the field-mass triple that counted the face. `RETREAT_BY_GEOMETRY`
ships `true` under that description. Frames never retreat on this data — unmeasured.

## Milestone 2 (v0.1.0) — what landed

- **Figure stage** (`src/figure.ts`): mark regions → families by leader linkage on
  `sameColorBar(pair)`; eligibility span ≥ 0.20 OR mass ≥ 0.003 (`[HELD]`); ink = P5 erosion
  mortality on the family's union support; election over the validator-defined feasible set
  (text floor as whole-ramp minimum; accent floor as the contract's conjunction via
  `firstInvisibleAccentOnRamp`; distinctness/collapses by `validatePalette`), foreground by
  ink → legibility → mass → chroma, accent by mass → chroma among families distinct from it;
  relaxation as-decided → gradient dropped → surface collapsed → escape (field first). User floors
  are an input to the election (re-pick), never a repair.
- **Bounded discovery** (`DISCOVERY_MAX_EDGE = 640`, `[HELD]`): marks, families and the retreat
  are read on a ≤640-px decode; every published colour is an exact full-resolution triple
  (inventory lookup, else snapped inside the pooled search radius and flagged off-artwork →
  ineligible). Cost at 3000²: **133 s → 6.9 s**; 1500²: 2.7 → 2.5 s; coverage-set-1 median 1.5 s,
  p95 4.6 s, max 8.9 s. Population lost: see `measurements/marks-loss-1.jsonl` (on the 1500² cover,
  1 of 3 eligible full-resolution families — a `#4d1837` plum at mass 0.29 — has no bounded
  counterpart within the bar; the bounded read found 5 eligible families to the full read's 3).
- **Geometric retreat** (`src/retreat.ts`), see above.
- Hard mode on coverage-set-1 (v0.1.0): **220/220 pass** on I3 and I4 (v0.0: 3 failures). Rates:
  gradient 119/220, surface collapsed 79, accent collapsed 68, escape 1.
- Round-1 palettes on the shared draw regenerated on v0.1.0 (`review-rounds/round-1/`); the
  beige-face probe now publishes `#8d8cc8 / #8d8cc8 / #00bcfa / #7f7ca7`.

## Milestone 3 (v0.2.0) — P2's text detector as the foreground's ink evidence

`src/text.ts`: P2 `tos/roles/text.ts` (post-fix) ported — stroke width from the distance-transform
ridge (2× lower median), row linkage by centroid-y/height, a row is text-shaped at ≥4 members with
stroke-width CV ≤ 0.4, height CV ≤ 0.35, collinearity ≤ 0.15 (all `[INHERITED]` P2 constants). A
family's components are the 4-connected pieces of its union support on the discovery raster.
Foreground order is now text-shaped → text area → legibility → mass → chroma; erosion mortality is
reported, not ordering. Evidence is computed for eligible families only (cost). Accent visibility
is computed once per relaxation state. Measurements (`measurements/scorecard-v0.2-coverage.txt`,
`robustness-v0.2.json`) are recorded in the report; **all timings from milestone 3 on were taken
under machine load 10–14 (the other two arms' sweeps) and are not comparable to milestone 1–2's.**

## Pre-registration 3 — does geometry discriminate inside the fit-rejected structure? (written BEFORE the run)

**Motivation.** Pre-registration 2 showed the reach rule inert: 19/20 chosen supports were the
whole unexplained remainder (area ≈ 1). The remainder is one candidate, so a rule over candidates
cannot discriminate. This experiment gives the rule something to discriminate between.

**Candidates (new).** On the discovery raster, the unexplained mask (pixels no accepted component
claims, after the ink veto) is split into its **4-connected pieces** (pieces ≥ 0.5% of the image),
plus the extensive-but-unaccepted component attempts. Each piece carries its own colour read (P5's
region representative rule applied to the piece's pixels) and geometry (reach, thickness,
enclosure, area).

**Rule RG-pieces** = pre-registration 2's rule over these candidates (thickness ≥ 0.03; greatest
reach if any ≥ 0.10, else largest area). **Baseline R-remainder** = what v0.2.0 ships (the whole
remainder's colour).

**Probe covers.** Every cover on which the retreat fires in demo-20 ∪ coverage-set-1 ∪ face-probe
∪ frame-probe, **minus the round-1 list** (`retreat-test-1.jsonl` names 19 such covers plus the
beige-face cover, which is in round 1 and is reported separately, never used to set anything).

**Two questions, two readings, fixed now.**
- Q1 (mechanical, this run): *does geometry discriminate?* Success = on ≥ 50% of the probe
  covers RG-pieces chooses a piece whose area is ≤ 0.8 of the remainder's area (i.e. a proper
  part, not the remainder again). Failure = geometry is inert on this structure too, and the
  retreat stays "read the remainder"; record as a negative result.
- Q2 (reviewer): *is the piece's colour a better ground than the remainder's?* Cannot be read
  mechanically. If Q1 succeeds, the covers where the two rules disagree are proposed as the fresh
  draws for round 2, with both palettes available for a pairwise round if the main tier wants one.

**Branches.** Q1 success → keep `RETREAT_BY_GEOMETRY` on the *pieces* candidate set only if the
beige-face cover still publishes a non-face, non-frame background under it (a regression there
is a hard stop; the cover is a check, not a tuning site); otherwise ship remainder-read and carry
the disagreement list to round 2. Q1 failure → nothing changes; report.

## Results — pre-registration 3: Q1 FAILS (0/19 proper-part choices) — negative result

`measurements/retreat-test-2.md`. On every no-field cover the remainder is one connected piece
covering 92–100% of the image: the fit rejected the whole picture, so there is no fit-rejected
*structure* for geometry to choose among. The retreat stays "read the remainder". The next honest
experiment (not built) is pre-registration 4: partition the remainder by colour family first, then
choose the ground among families by reach/thickness.

## Pre-registration 4 — partition the remainder by colour family, then choose the ground by geometry (written BEFORE the run)

**Candidates.** On a no-field cover, the unexplained remainder's pixels (discovery raster) are
binned in OKLab at half the pooled bar and the bins are leader-linked by mass into **colour
families** at `sameColorBar(pair)`; each family's support is its pixels; families under 2% of the
remainder are dropped. Each family carries reach, thickness, enclosure, area, and the colour read
(most massive exact triple inside the pooled bar of the family's median).

**Rule RG-families** = pre-registration 2's rule over these candidates (thickness ≥ 0.03; greatest
reach if any ≥ 0.10, else largest area). **Baseline** = v0.2.0's remainder read.

**Probes.** The 18 retreat covers outside round 1 (`retreat-probe-2.txt`). The beige-face cover is
a *check* only: RG-families must not pick the face beige (`#fae8d0` family) or the thin frame; a
regression there stops the rule regardless of Q1.

**Readings, fixed now.** Q1 (mechanical): the rule is *doing work* when its chosen family's colour
differs from the remainder read beyond `sameColorBar` on ≥ 30% of probes (6/18); below that the
partition changes nothing and the experiment is a negative result. Q2 (reviewer): which colour is
the better ground is not readable here; the disagreeing covers are the proposed round-2 fresh draws,
both palettes kept.

**Branches.** Q1 met and beige check passes → RG-families is a candidate for shipping, gated on the
reviewer's round-2 reading (not shipped on Q1 alone). Q1 met, beige check fails → not shipped;
recorded. Q1 not met → negative result; the retreat stays as is.

## Results — pre-registration 4: Q1 met on the letter (7/18), negative in substance

`measurements/retreat-test-3.md`. Families at the same-colour bar fragment a no-field remainder
into many small families (largest 2–15% of the remainder); the rule picks nothing on 11/18 and a
2–8% fragment by the area fallback on 7/18; the beige-face check picks nothing (frame and face both
fail the thickness gate). Not shipped. Three experiments now agree that reach/thickness/enclosure
have no candidate set to discriminate on for no-field covers at this granularity.

## Milestone 4 (v0.3.0) — pixel-population family partition

`buildFamiliesFromPixels` (`src/figure.ts`): every residual pixel of the discovery raster (fit
weight < 0.5) is binned in OKLab at half the pooled bar (`PIXEL_BIN`, `[HELD]`); bins are leader-linked
in descending mass at `sameColorBar(pair)`; a family's representative is the most massive exact triple
inside the pooled bar of its per-channel median (population statistic, no region leader); families
under 0.1% of the residual (`PIXEL_FAMILY_MIN_SHARE`, `[HELD]`) are dropped. The mark reader now
runs only for the retreat. The v0.2.0 region path is kept behind `A_FAMILY_PARTITION=regions` and is
**byte-identical on demo-20 (20/20)** with the switch off. The new partition changed 19/20 demo-20
palettes. Hard mode on coverage-set-1: 220/220.

**Watch item (count, no fix):** on coverage-set-1 at v0.3.0, the surface collapses on 69/220 covers
and on **63 of those an eligible family distinct from every published colour exists** (48 with mass
≥ 1%); the accent collapses on 19/220, 13 with such a spare (9 with mass ≥ 1%). All 63 surface
collapses come from the relaxation ladder's `surface-collapsed` state (election states: as-decided
151, flat 0, surface-collapsed 63, escape 6) — i.e. no eligible family passed the validator against
the as-decided field, most plausibly distinctness against the surface/stops, and the ladder gave up
the surface rather than the foreground candidate. Recorded; the plausible cause is untested.

## Results — milestone 4: the pixel-population partition is WORSE; reverted (v0.3.1)

`measurements/robustness-v0.3.json` (600 trials, % moved) v0.3.0 vs v0.2.0: pairs **82.5** (77.0) ·
q92 **61** (32) · q85 **72** (55) · q75 **80** (59) · dither **72** (36); roles bg 20.3 (20.3) · sf 22.0
(20.7) · **fg 55.2 (42.7)** · **accent 52.2 (43.2)**; ratio 1.02. Every perturbation arm roughly
doubled. Reading: binning *all* residual pixels at half the pooled bar makes every JPEG/dither
noise pixel a family member, and leader linkage by bin mass is itself order-sensitive, so the
partition is re-seeded by noise even more than by region churn. The attribution was right about
*where* the instability is; this was the wrong fix. v0.3.1 puts the default back on the v0.2.0
region path (byte-identical on demo-20, 20/20); the pixel path stays behind `A_FAMILY_PARTITION=pixels`
as a measured negative. Next candidates for the partition, not built: (i) bins at a coarser edge
with a mass floor per bin before linkage (noise pixels never seed), (ii) linkage over mark
regions but with the family representative as a population statistic (the other half of the
attribution's prescription, untested on its own).

**Cost, quiet machine (load 2.0–2.9), single worker, v0.3.1:** demo-20 (300²) median **222 ms**,
p95 526 ms; 640² stages decode 70 / fit 50 / components 376 / marks 627 ms; **1500² 2.5 s; 3000²
6.7 s.** The milestone-3 "3–5 s at 300²" was contention, not the detector.

## Milestone 5 (v0.4.0) — the surface-collapse defect, and partition candidate (ii)

**Diagnosis (10 of the 63 covers, `diagnose-collapse.ts` with the per-state election trace):** on
every one the election started in the `surface-collapsed` state — the surface had collapsed
**upstream, in the field stage** (P5's surface target snapped inside the bar of the background),
not in the ladder. The trace shows 1–9 eligible families clearing the text floor per cover and only
two validator refusals in total (`I3.foreground-accent-not-separated`), i.e. the candidates were
fine; the design simply never offered a mark family the *surface* seat. The coordinator's reading
("candidates fail against the gradient interior") is not what the trace shows on these covers:
`gradientDecided` is false on all ten.

**Fix (`SURFACE_FROM_FAMILY`, on):** a new ladder state `surface-from-family`, tried before
`surface-collapsed` (and after `flat` when the field pair exists): eligible families holding ≥ 2%
of the image (`SURFACE_FAMILY_MIN_MASS`, `[HELD]` — a field is large) are offered the surface seat,
largest first, flat; the validator decides distinctness from the background; the foreground and
accent are then elected among the remaining families. **Partition candidate (ii)
(`POPULATION_REPRESENTATIVE`, on):** region-leader linkage unchanged; the family's published colour
is now the per-channel median over every member pixel → most massive exact triple inside the pooled
bar of it (full-resolution lookup, else snap). Candidate (i) (per-bin mass floor) is not built: a
mass floor before linkage is the eligibility-floor shape the campaign falsified, and I have no
argument that it is different. Both switches off ⇒ byte-identical to v0.3.1 on demo-20 (20/20).
Both on changed 17/20 demo-20 palettes; `surface-from-family` fired on 2/20 (`…dd225466f4` surface
`#f4f1de`; `…c5ac790164` surface `#f3f3f3` on `#f9fbf8` — passes the validator at 1.3× the bar,
the kind of pair the reviewer has called "almost indistinguishable"; watch).

**v0.4.1 corrections, measured on coverage-set-1 (collapse-watch):** (1) v0.4.0's surface-from-family
picked the *background's own* family on 44/55 covers (the assembled palette read as a declared
collapse and the validator accepted it) — fixed by excluding families whose colour collapses onto
the background; (2) taking the surface cost the accent on most covers (accent collapses 19→83
with surface-from-family alone) — fixed by an accent-preserving pass order (surface-from-family
with an accent → surface-collapsed with an accent → then without); (3) the population
representative **alone** tripled accent collapses (19→72: family colours converge toward each
other under the median and stop being distinct) — **off by default, recorded as a negative** for
partition candidate (ii) as implemented.

**Result, v0.3.1 baseline → v0.4.1 (coverage-set-1, 220):** surface collapsed **79 → 53** (with a
spare family ≥ 1%: **31 → 8**); accent collapsed 68 → 68 (spare ≥ 1%: 33 → 31); both collapsed 28 →
26; `surface-from-family` fired on 26 covers, none of which collapses the surface, 2 of which
collapse the accent. Hard mode 220/220. **Robustness v0.4.1 (600 trials, % moved) vs v0.2.0:** pairs **81.5** (77.0) ·
q92 33 (32) · q85 56 (55) · q75 59 (59) · dither 36 (36); roles bg 20.3 (20.3) · **surface 26.2
(20.7)** · fg 42.8 (42.7) · accent 42.8 (43.2); ratio 0.89. The surface seat taken from a family
is less stable than a collapsed one (a family flips, a collapse does not): +5.5 points on the
surface role, +4.5 on rendition pairs, perturbation arms unchanged. Trade recorded: 26 fewer
surface collapses on coverage-set-1 against that instability; the reviewer's round-2 reading
decides whether the seat is worth it.
Watch: the surface taken from a family can sit at ~1.3× the bar from the background
(`…c5ac790164`: `#f3f3f3` on `#f9fbf8`) — legal, and the pair class the reviewer has called
"almost indistinguishable".

## Accent collapses — diagnosis (no fix)

`accent-spare.ts` recount on coverage-set-1 at v0.4.1 against the contract's own accent test: of 68
accent collapses, **9 have no foreground at all** (escape covers, all families near the field);
**32 have a family distinct from every published colour by the same-colour bar**, and of those
**24 are refused by the accent conjunction** (|raw APCA| below ε_accent AND OKLab distance below
`ACCENT_FUNCTIONAL_DISTANCE` = 0.14591 `[UNCALIBRATED]` at some ramp point) and **8 by the
foreground↔accent separation** (`FOREGROUND_ACCENT_SEPARATION_DISTANCE` = 0.0744). **True spares
(visible under the conjunction, separated from the foreground, bar-distinct): 0/220.** The 10-cover
trace (`diagnose-collapse.ts`, `ROLE=accent`) agrees: `visibleAccents` = the foreground itself and
nothing else; no validator refusal is recorded because no candidate reaches the validator. So the
refusing clauses are the contract's two accent constants, not anything in this arm's election; the
earlier "31 with a spare ≥ 1%" over-counted spares by using the same-colour bar where the contract
uses the functional distance. Nothing changed; the pair (0.14591 uncalibrated, 0.0744 inherited) is
the reviewer's/contract's to move, and round-2 cover 2 carries the case.

## The no-field class, sized (2026-08-29, v0.4.1)

On coverage-set-1 the **global fit explains less than half the image on 159/220 covers (72%)** — the
"field-first" arm runs on P5's component recursion, not on one global field, on almost three
covers in four. The **declared retreat** (no accepted component; ground = the remainder read)
fires on **18/220 = 8.2%**. Fresh draws so far: round 1 0/4, round 2 3/5 → **3/9 = 33%** of the
fresh covers the reviewer has seen were retreat covers, and all three graded weak or unacceptable.
By the corpus number this is a corner (< 15%); by what reaches the reviewer it is a third of the
fresh evidence and the arm's worst grades. Three pre-registered attempts (2, 3, 4) to choose the
ground by geometry inside that class were negative. Stated plainly: **the arm has no structural
answer for the no-field class, and it is over-represented in what gets judged.** The candidate
not yet tried is the one the reviews would predict: a coarser colour partition of the remainder
(families at several bars, or leader linkage over mark regions) before geometry.

## Pre-registration 5 — accent collapses when the accent is not a different artwork colour from the foreground (written BEFORE the run)

**Rule (`ACCENT_MODE_TEST`, no distance constant).** For a candidate (foreground, accent) pair,
sample the OKLab segment between the two published colours at 9 interior points; at each sample
and at both ends count the discovery-raster residual pixels within the *pooled same-colour bar* of
the point (the contract's ruler; a search radius, not a judgement). The pair is **one artwork
colour** iff the density along the segment never drops below the smaller end density — no valley
between them. Such an accent is refused; the accent collapses if no other candidate survives.
Nothing is compared against a fraction or a distance; the only inputs are the contract's ruler
and the artwork's own pixels.

**Probes.** coverage-set-1 minus both round lists (off-round). Round-2 cover 8 (`…5c09139`) is a
*check*: the test must collapse its accent (the reviewer's note); it sets nothing.

**Readings, fixed now.** (a) Cover-8 check passes. (b) On coverage-set-1 the test fires (collapses
an accent v0.4.1 published) on some covers, and the fired pairs' median OKLab distance is below the
unfired pairs' median (sanity: it fires on near pairs, not far ones). (c) Robustness (600 trials):
accent moved ≤ v0.4.1's 42.8 + 2 points and pairs not worse by > 2. **Adopt iff (a), (b) and (c)
all hold**; otherwise off, recorded.

## Results — pre-registration 5: check (a) FAILS; not adopted

Implemented (`sameArtworkColour`, `makeColourDensity` in `src/figure.ts`, byte-identical 20/20 with
the switch off). On the check cover (round-2 cover 8) the residual density along the black→olive
segment is `31773, 27853, 2624, 239, 175, 190, 154, 126, 123, 111, 122`: the olive end (122) is the
sparse tail of the black, and one interior sample (111) sits 11 pixels below it — a "valley" by
the letter, so the test calls them *different* and does not collapse the accent the reviewer
called the same colour. On demo-20 the same rule fires on 4 covers, including a near-black
accent against a mauve foreground (`…949021f65e`, round-1 cover 4) — pairs no reader would call one
colour — because the dark end is sparse and the artwork's mid-tones keep the path above it. So
the constant-free "no valley" rule is wrong in both directions: it reads sparse tails as separate
modes and dense mid-tones as connections. The fix that would make it work (a valley *relative* to
the larger end, or to a fraction) is the margin-in-another-coordinate the evidence review warned
about, and is not taken. **Off** (`ACCENT_MODE_TEST`), recorded as a negative; v0.4.2 = v0.4.1
behaviour. The reviewer's datum on cover 8 stands unanswered: the artwork's colour *count* is what
was read, and no density statistic of this shape reproduces it.

## Pre-registration 6 — the no-field ground from Arm B's nesting structure (written BEFORE the run)

**Rule.** In the retreat regime only (no accepted field component), the ground colour is the
representative of Arm B's **canvas node** — tree of shapes on the ≤640 discovery decode,
persistence-at-the-bar retention, majority descent with the F3 fix (`src/tree-b/`, provenance
`3991a6a4`; B measured canvas bbox moved 0/100 under dither, reachability 98.1%) — looked up in the
full-resolution inventory. Everything outside the retreat regime is untouched (byte-identical by
construction: only the `declaredRetreat` branch reads it).

**Probes.** The 18 retreat covers of coverage-set-1 (`nofield-count` list), the two face covers,
and the 8 frame probes (retreat does not fire on them; reported for information only).

**Bar, fixed now (the coordinator's).** On the two face covers the ground must be neither the
face colour (beige `#fae8d0` family / pink) nor the frame band (blue `#03befc` family on the beige
cover). On the 18: count how many grounds change from the remainder read; eyeball none. **Adopt
iff the bar holds on both face covers**; otherwise off, recorded.

## Results — pre-registration 6: bar FAILS; not adopted

`measurements/retreat-test-4.md`. On the beige-face cover Arm B's canvas is the blue frame band
(`#00bdfd`, 12% share, 0 steps, ground-bound — B's own recorded F3 frame failure). On 17/19 retreat
covers the canvas is a 0.5–3% border band (majority descent never starts: no child holds a
majority of the root), so its colour is a sliver, not a ground. Not wired into the candidate;
v0.4.2 unchanged (byte-identical trivially). Four no-field ground attempts (pre-regs 2, 3, 4, 6)
are now negative.

## Pre-registration 7 — figure families over Arm B's pigments (written BEFORE the run)

**Rule (`FAMILY_PARTITION = "pigments"`).** One figure family per Arm B pigment (tree of shapes on
the ≤640 discovery decode, persistence-at-the-bar retention, patches, leader linkage into pigments —
`src/tree-b/`, provenance `3991a6a4`); the family's support is the pigment's pixels, its colour the
pigment's exact triple looked up at full resolution (else snapped), span/mass eligibility, ink and
text evidence, election, floors and ladder all unchanged. The region path (`"regions"`, v0.4.2)
stays behind the switch; **byte-identical with the switch on `regions`** is the guard.

**Bar (the coordinator's), fixed now.** On 600 trials the foreground's moved share must drop
**below 30%** (from 42.8) with hard mode still 220/220 on coverage-set-1 and the collapse counts
(surface 53, accent 68 at v0.4.1) **not worse**. Adopt iff all three hold; otherwise off, recorded.

## Open items (v0.2.0)

- Robustness v0.2.0 (600 trials, % moved): pairs 77.0 · q92 32 · q85 55 · q75 59 · dither 36; roles
  bg 20.3 · sf 20.7 · fg 42.7 · accent 43.2; reviewed/unseen ratio 0.86. Versus v0.1.0: pairs +3.5,
  q92 −3, q85 +3, q75 −2, dither +3, fg unchanged, accent +4 — the text detector did **not** buy
  foreground stability (the 31→43 rise came with the family election itself, v0.0→v0.1).
- Cost regressed under milestone 3 by the text detector: single-process ~3–5 s at 300² under load
  ~11 (v0.1: ~1–1.5 s); components labelling is single-pass now; the remaining cost is P5's own
  component fit and mark read plus the contract ramp sampler in the election. Not re-measured on a
  quiet machine.
- Retreat: 7.6% of covers publish the remainder's robust colour as ground; pre-registration 4
  (family-then-geometry) is the designed follow-up.
- Near-white accent on near-white field admitted by the contract's default floor (`…790164`).

## Open items (v0.1.0)

- **Commit signing is blocked** ("1Password: failed to fill whole buffer") — all v0.1.0 work is
  staged, uncommitted; the round payload's fingerprint is honestly `dirty: true` at `c33d2456`
  and `check.ts` reports that one failure. Needs the vault unlocked, then one commit and a
  re-build of the payload with `dirty: false`.
- The marks-loss measurement shows the bounded read *changes* the family set (5 vs 3 eligible on
  the 1500² cover), not only loses from it — the discovery raster's own fit differs slightly from
  the full-resolution fit. Report only; not priced.
- No text detector: ink evidence is erosion mortality, which the build review noted degenerates to
  "everything below the erosion scale dies" on small marks. On demo-20 it separated title text from
  blobs on the covers inspected, but it is not P2's `roles/text.ts`.
- The accent conjunction admits a near-white accent on a near-white collapsed field (`…790164`:
  `#f3f3f3` on `#f9fbf8`, APCA 4.5 > ε 2.5, distance 0.022) — the contract's own floor at its
  default; a reviewer "almost indistinguishable" note here would be a margins datum, not a bug.
- Robustness v0.1.0: 600 trials in flight (`measurements/robustness-v0.1.json`).
- Ground-test pre-registration 1 (component rules) stands as a negative result; frames unhandled.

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
