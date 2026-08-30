# `oracle-upper-bound` — the Phase 3 upper-bound experiment

**Dev-time only. Nothing here ships, and nothing here is a candidate for integration.**

Every plain-code arm fails the same covers: a face taken as background, a frame stealing the ground,
a label-logo colour published, title text not seated as foreground. The hypothesis this arm tests is
that the missing piece is **object perception, not colour statistics**. It gives a role assigner the
dev-time oracle's SAM masks and VLM concept labels — information a runtime pipeline cannot have —
and asks whether role assignment becomes right. **Three of those four classes are in scope; the
frame is not**, because SAM cannot see one (see "There is no `frame` group" below).

If it does, the plain-code arms have a target worth chasing and a measurement of how far they are
from it. If it does **not**, the complaint class is not about object perception and the arms should
stop reaching for one.

## What it is given

`research/v3/data/sam/sam-eval-142-v5-allnouns.jsonl` — 142 covers, 7,431 regions, COCO compressed
RLE, **at native resolution** (measured: every cover's `mask_width x mask_height` equals its header
dimensions, so nothing is rescaled). Regions pass the run's **own** calibrated cut, applied verbatim
(`oracle/sam/config.py`: `text_like` 0.697295, `cjk_script` 0.392655, pooled 0.578,
`max_area_fraction` 0.5) rather than re-chosen here.

## The role rules

| role | rule |
|---|---|
| residual | image **−** (subject ∪ text ∪ badge). `scene` nouns (sky, wall, floor, water…) stay in it — they are what the field *is*. **The residual is not the background** (below). |
| background / surface / gradient | **Arm B's field reader, run on the residual pixels only.** It decides flat / two-block / ramp and which colours are bg and surface; this arm asserts nothing. |
| foreground | the dominant exact colour of the `text` masks, largest text first; falls back to **Arm B's rule** when no text colour is a contract-feasible candidate. The fallback rate is counted (`foregroundSource`). |
| accent | the most salient `subject`-mask colour (area × distance from background, in bar units). Collapses when nothing eligible is feasible. |
| never published | **`badge` — label logo, emblem, sticker, watermark, parental-advisory mark, barcode — takes no seat at all**, foreground included. |

### The claim under test, corrected 2026-08-30

The first version of this arm assumed the residual **was** the background and read its colour. That
is ruling **R-3**, and `oracle/sam/RESIDUAL_PURITY_VERDICT.md` measured it and did not adopt it,
twice: stratum-reweighted pure-field **0.24** (round 1) then **0.40–0.56** (round 2) against a
pre-registered **0.75** bar, with the reviewer describing a typical residual as *"mostly field with
a flame/caption left in it"*. The claim is therefore the narrower, genuinely new one:

> **With the figure removed, does the existing field reader find the ground?**

Nothing in this arm asserts that a residual pixel is field. `field.ts`'s robust Tukey fit decides,
and `isFigure` reads **its** rejections — Arm B's own definition, restored. Measured on the 30-cover
set: the fit explains a mean **50.7%** of the residual, so half of what survives subtraction is
still figure to the machinery that has to publish. That number is the corrected claim's whole point.

### There is no `frame` group

SAM sees things, and a frame is not a thing. `frame` appears as a VLM noun on 3 of 142 covers and
**zero** of those regions clear the run's calibrated cut. The concept is dropped from the design
rather than left as code that never runs. **The frame-steals-the-ground class stays an algorithmic
problem** for the plain-code arms; this experiment says nothing about it.

## What is copied, and from where

Everything about the *contract* is Arm B's, copied with a `PROVENANCE:` header from
`.worktrees/b-tree-first` at commit `8bd84622`, so a difference between the two arms on one cover is
a difference in **evidence**, not in machinery:

- `src/pipeline.ts` — decode, `representativeColor` (bounded discovery removed; this arm is native-only)
- `src/field.ts` — the robust affine field form, **canvas replaced by the residual** (the one O-EDIT)
- `src/seating.ts` — feasible-set enumeration, relaxation ladder, escape. T1/T2 replaced by O1–O3; badge colours barred before any test runs
- `src/gradient/*`, `src/fast-bar.ts`, `src/constants.ts`, `src/arm-constants.ts` — verbatim
- contract validation: `research/v3/src/contract/invariants.ts`, hard mode, source support included

Written for this arm: `src/masks.ts`, `src/concepts.ts`, `src/regions.ts`, `src/oracle-constants.ts`.

## Running it

```
node --experimental-strip-types research/v3/prototypes/oracle-upper-bound/tools/survey.ts
node --experimental-strip-types research/v3/prototypes/oracle-upper-bound/tools/pick-set.ts
node --experimental-strip-types research/v3/prototypes/oracle-upper-bound/tools/run-set.ts
node --experimental-strip-types research/v3/prototypes/oracle-upper-bound/tools/run-arm-b.ts
node --experimental-strip-types research/v3/prototypes/oracle-upper-bound/tools/compare.ts
node --experimental-strip-types research/v3/prototypes/oracle-upper-bound/tools/stage-round.ts
node --experimental-strip-types research/v3/prototypes/oracle-upper-bound/tools/stage-034.ts   # pair-034 + pair-035, from the second SAM run
```

One process at a time. `run-arm-b.ts` shells out to Arm B's own `tools/run-one.ts` in Arm B's
worktree and writes nothing there.
