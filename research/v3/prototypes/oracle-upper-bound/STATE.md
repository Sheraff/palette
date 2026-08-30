# `oracle-upper-bound` — STATE

**Written 2026-08-30.** Design source: the Phase 3 upper-bound brief. Contract source:
`research/v3/PHASE_0_DECISIONS.md` §2/§4. Machinery source: Arm B at `8bd84622`
(`.worktrees/b-tree-first`), copied with `PROVENANCE:` headers.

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
  raw run and none of those regions clears the calibrated score cut. **The frame class is untested
  by this experiment**, and the frame rule in `concepts.ts` is code that never fired.

Consequence, stated plainly: the brief's bar — *"oracle side preferred on ≥ 2/3 of items where Arm B
was weak/unacceptable in rounds 1–2"* — **cannot be evaluated as written**, because no round-1/2
cover can be in the set. The round it stages asks the class-analogue question instead, and the
"needs masks" list below is what would make the literal bar answerable.

### Needs masks (for the orchestrator; not run here)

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

1. **A pigment never spans two groups.** The same hex inside a text mask and inside the ground is two
   pigments here. Provenance decides the role, so provenance cannot be summed away.
2. **No persistence, no ink.** Both are tree statistics; there is no tree. `persistenceBars` carries
   a stand-in (distance to the ground's dominant colour, in bar units) and `inkFraction` is 0, so
   Arm B's T5 degenerates to area.
3. **Leader linkage in descending count order** builds the per-group colour clusters. This is the
   order-dependence the build review flagged in Arm B's proposal and Arm B fixed with sorted-edge
   linkage. It is *not* fixed here: this arm measures an upper bound on role assignment, not
   robustness, and its churn has never been measured. **Do not carry this file into a shipping arm.**
4. **The seating's choice sequence is O1–O3 then Arm B's T3–T6.** O1 text / O2 largest-text-first /
   O3 accent salience replace Arm B's T1 stratum and T2 ink.
5. **The accent seat is reachable only from a `subject` mask.** `badge` and `frame` colours are
   barred outright rather than down-ranked.

## Measurements

- `measurements/mask-survey.json` — coverage, vocabulary, per-cover class.
- `measurements/experiment-set.json` / `.covers.txt` — the 30-cover set.
- `measurements/oracle-set.jsonl` — this arm's palettes, masks used, per-role why.
- `measurements/arm-b-set.jsonl` — Arm B's HEAD default on the same covers.
- `measurements/staging-summary.json` — the two fingerprints the round stages.

## Open items

- The `frame` rule has never fired (no masked cover has a frame region above the cut).
- The `scene`-noun watchlist in `concepts.ts` is `[UNCALIBRATED]` and load-bearing on photographic
  covers; only the ground-area guard stands behind it.
- The ground relaxation ladder ("subject returned to the ground", "whole image") is per-cover
  reported but has not been reviewed.
