# `oracle-upper-bound` — STATE

**Written 2026-08-30; corrected the same day** against the Phase 0 SAM record
(`oracle/sam/RESIDUAL_PURITY_VERDICT.md`, `oracle/premise/GROUND_FREETEXT_SYNTHESIS.md`) — see
"Corrections" below. Design source: the Phase 3 upper-bound brief. Contract source:
`research/v3/PHASE_0_DECISIONS.md` §2/§4. Machinery source: Arm B at `8bd84622`
(`.worktrees/b-tree-first`), copied with `PROVENANCE:` headers. Version `oracle-upper-bound-0.2.0`.

## Corrections applied (0.1.0 → 0.2.0)

1. **The claim changed, because the old one was already measured and not adopted.** "Ground = image
   minus masks, read its colour" is **R-3**: pure-field 0.24 (round 1) and 0.40–0.56 (round 2)
   against a pre-registered 0.75 bar, in both cases *"mostly field with a flame/caption left in
   it"*. The arm now runs **Arm B's field reader on the residual pixels only** and lets that
   machinery decide flat/two-block/ramp and bg/surface. Nothing asserts a residual pixel is field:
   `figureFraction` is written by the fit, and `isFigure` is Arm B's `figureFraction > 0.5` again.
   The new claim: **with the figure removed, does the existing field reader find the ground?**
   Measured on the 30-cover set: the fit explains a mean **50.7%** of the residual.
2. **`frame` dropped from the design.** SAM cannot see non-things; `frame` clears the cut on zero of
   142 covers. **The frame class stays algorithmic** — this experiment says nothing about it.
3. **The badge→foreground defect is fixed.** `emblem`, `sticker`, `parental-advisory`, `barcode` and
   watermarks are one `badge` group, **ineligible for every seat**. In 0.1.0 two covers published a
   badge colour as the foreground; in 0.2.0, none do.
4. **The text leak is counted, not hidden.** Foreground source over the 30 covers: **21 text-mask,
   7 fallback-no-text-pigment, 2 fallback-text-infeasible** — the fallback to Arm B's rule fires on
   **9 of 30 (30%)**. 5 of 30 covers have **zero** text masks above the run's cut.

**What the corrections moved:** the background and surface are **unchanged on all 30 covers**
(the field reader was already Arm B's, and the frame group never fired). Three covers moved in the
figure seats — all three are correction 3 — and they are listed in `measurements/corrections-diff.md`.

**This is a dev-time experiment. Nothing in it ships and nothing in it is a candidate.**

## The pre-registered question (written before the round is staged)

> With perfect object information, do role assignments become right?

## The mask coverage that shapes everything below — measured, not assumed

`tools/survey.ts`, over `data/sam/sam-eval-142-v5-allnouns.jsonl`:

- **142 covers carry masks.** 7,431 regions; 24 concepts survive the run's own calibrated cut;
  207 distinct VLM nouns behind the `dyn-*` tags.
- **Every cover's masks are at native resolution** (`mask_width x mask_height` = header dimensions,
  142/142). Nothing is rescaled anywhere in this arm.
- **0 of the 13 round-1/round-2 covers have masks.**
- **1 of the 35 Phase-2 covers the reviewer commented on has masks**
  (`ab67616d00001e020000269ead63cf2376a6b67d`). The three covers carrying the *face-as-field* and
  *label-logo* complaints — `…46be9b20`, `…90bed1b2`, `…3bebdb3152` — do **not**.
- **No cover has a `frame` mask after the cut.** `frame` appears as a VLM noun on 3 covers in the
  raw run and none of those regions clears the calibrated score cut. The concept is **dropped from
  the design** (correction 2), not left as dead code. **The frame class stays algorithmic.**

Consequence, stated plainly: the brief's bar — *"oracle side preferred on ≥ 2/3 of items where Arm B
was weak/unacceptable in rounds 1–2"* — **cannot be evaluated as written**, because no round-1/2
cover can be in the set. The round it stages asks the class-analogue question instead, and the
"needs masks" list below is what would make the literal bar answerable.

### Closed 2026-08-30: the second SAM run landed

`data/sam/sam-phase3-1-allnouns.jsonl` — **42 covers**, native RLE, concept-set hash `d49a63c4…`,
the same calibrated cut as `eval-142`, `dynamic_derivation` present on all 42. It carries **all 14**
of the covers listed below as "needs masks" — the whole round-1/round-2 list plus the label-logo
cover. The file lives in the main checkout, not this worktree's `data/sam/` (that directory belongs
to the oracle SAM workstream); `tools/stage-034.ts` finds it through `git rev-parse --git-common-dir`
and reads it without copying or committing it.

`pair-034` (10) and `pair-035` (10) are staged from it, failing covers first. **`pair-034` is the
batch where the brief's original bar is answerable** — every item is a cover Arm B was graded weak
or unacceptable on in rounds 1–2. 22 of the 42 covers remain unstaged; they are Phase 2 covers with
standing written complaints and are available for a later round.

Results over the 20 staged: **0 contract violations**, oracle side. The ground (bg **and** surface)
differs from Arm B on **15 of 20** — and on **10 of the 14** round-1/2 + complaint covers, which is
the number the field claim turns on. Foreground source over the 20: 10 text-mask, 6
fallback-no-text-pigment, 4 fallback-text-infeasible — the text leak costs the foreground rule
**half** of these covers, against 9/30 on `eval-142`.

### Needed masks (list closed by the run above; kept for the record)

Round-1 / round-2 covers, all 13:

```
ab67616d0000b27300094a786a28459646be9b20   ab67616d00001e02000f9ddb5dfe0c2590bed1b2
ddd8a0e7961edcf8e95b771ae0d9b8c5           ab67616d00001e0200001073a73e3a949021f65e
ab67616d00001e02000bb7843b5e4572ce89fe0c   ab67616d00001e020010fe367a0d2ff504efb995
ab67616d0000b273000131a334d00155369bb7b9   ab67616d0000b27300096a633744f98a17e8f81f
ab67616d00001e020012f9db24c5203787b17bb1   ab67616d00001e02000485aa752a4671880731ca
ab67616d0000b273000c550197e477cd44a5744f   ab67616d0000b273000fe1a62d8cc2643cb2cca1
21bebfd319e1d7a27648b317a5c09139
```

Plus the three complaint covers that name the classes this arm exists to fix:
`ab67616d0000b27300094a786a28459646be9b20` (face-as-field, also in the list above),
`ab67616d00001e02000f9ddb5dfe0c2590bed1b2` (pink face as background, also above),
`ab67616d0000b273000146db0ad7d43bebdb3152` (label-logo colours published).

The full 34-cover list of commented-but-unmasked covers is in
`measurements/mask-survey.json` → `commentedCovers.needsMasks`.

## Deviations from Arm B, recorded rather than argued

1. **A pigment never spans two groups.** The same hex inside a text mask and inside the residual is
   two pigments here. Provenance decides the role, so provenance cannot be summed away.
2. **No persistence, no ink.** Both are tree statistics; there is no tree. `persistenceBars` carries
   a stand-in (distance to the residual's largest colour, in bar units) and `inkFraction` is 0, so
   Arm B's T5 degenerates to area.
3. **Leader linkage in descending count order** builds the per-group colour clusters. This is the
   order-dependence the build review flagged in Arm B's proposal and Arm B fixed with sorted-edge
   linkage. It is *not* fixed here: this arm measures an upper bound on role assignment, not
   robustness, and its churn has never been measured. **Do not carry this file into a shipping arm.**
4. **The seating's choice sequence is O1–O3 then Arm B's T3–T6.** O1 text / O2 largest-text-first /
   O3 accent salience replace Arm B's T1 stratum and T2 ink.
5. **The accent seat is reachable only from a `subject` mask**, and `badge` colours take no seat at
   all — barred outright rather than down-ranked.

## Measurements

- `measurements/mask-survey.json` — coverage, vocabulary, per-cover class.
- `measurements/experiment-set.json` / `.covers.txt` — the 30-cover set.
- `measurements/oracle-set.jsonl` — this arm's palettes, masks used, per-role why.
- `measurements/arm-b-set.jsonl` — Arm B's HEAD default on the same covers.
- `measurements/staging-summary.json` — the two fingerprints the round stages.

## `pair-034` released — what it returned

`review-rounds/pair-034/VERDICTS.md` + `verdicts.json`, decode verified against the batch log
(20/20 side-comparisons, 0 mismatches). **5–5**: the original bar FAILS (5/10 < 2/3), the falsifier
does NOT fire (5/10 is not < 1/2), the foreground bar FAILS (2/5), the field bar PASSES (5/6). The
branch that fires is the mirror of the one pre-registered: the field improves, the foreground does
not.

**No `endorsed-sample` record exists for the batch**, contrary to the hand-off description; the one
composed palette lives inside a verdict comment and a second composition was never persisted.

**The frame is back, from the reviewer's own words.** On `…46be9b20` the note reads: *"both use
light blue as the background, which it is not (light blue is the main typography, and the frame
around the artwork)"*. Correction 2 dropped the `frame` concept because SAM clears no frame region
above the cut — and this is the cover where a frame colour was published as the ground **by both
arms**. The class is confirmed as algorithmic and unaddressed, exactly as `concepts.ts` predicted,
and it is now the round's single most legible defect.

## Open items

- The `scene`-noun watchlist in `concepts.ts` is `[UNCALIBRATED]` and load-bearing on photographic
  covers; only the ground-area guard stands behind it.
- The ground relaxation ladder ("subject returned to the ground", "whole image") is per-cover
  reported but has not been reviewed.
