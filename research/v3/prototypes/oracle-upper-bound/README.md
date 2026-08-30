# `oracle-upper-bound` — the Phase 3 upper-bound experiment

**Dev-time only. Nothing here ships, and nothing here is a candidate for integration.**

Every plain-code arm fails the same covers: a face taken as background, a frame stealing the ground,
a label-logo colour published, title text not seated as foreground. The hypothesis this arm tests is
that the missing piece is **object perception, not colour statistics**. It gives a role assigner the
dev-time oracle's SAM masks and VLM concept labels — information a runtime pipeline cannot have —
and asks whether role assignment becomes right.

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
| ground | image **−** (subject ∪ text ∪ badge ∪ frame). `scene` nouns (sky, wall, floor, water…) stay in the ground — they are what the ground *is*. |
| background / surface / gradient | Arm B's field form, run on the ground pixels only. |
| foreground | the dominant exact colour of the `text` masks, largest text first; falls back to the best contract-feasible figure colour when no text colour is feasible. |
| accent | the most salient `subject`-mask colour (area × distance from background, in bar units). **`badge` (label logo, watermark, parental advisory, barcode) and `frame` colours are barred.** Collapses when nothing eligible is feasible. |

## What is copied, and from where

Everything about the *contract* is Arm B's, copied with a `PROVENANCE:` header from
`.worktrees/b-tree-first` at commit `8bd84622`, so a difference between the two arms on one cover is
a difference in **evidence**, not in machinery:

- `src/pipeline.ts` — decode, `representativeColor` (bounded discovery removed; this arm is native-only)
- `src/field.ts` — the robust affine field form, **canvas replaced by the ground** (the one O-EDIT)
- `src/seating.ts` — feasible-set enumeration, relaxation ladder, escape. T1/T2 replaced by O1–O3
- `src/gradient/*`, `src/fast-bar.ts`, `src/constants.ts`, `src/arm-constants.ts` — verbatim
- contract validation: `research/v3/src/contract/invariants.ts`, hard mode, source support included

Written for this arm: `src/masks.ts`, `src/concepts.ts`, `src/regions.ts`, `src/oracle-constants.ts`.

## Running it

```
node --experimental-strip-types research/v3/prototypes/oracle-upper-bound/tools/survey.ts
node --experimental-strip-types research/v3/prototypes/oracle-upper-bound/tools/pick-set.ts
node --experimental-strip-types research/v3/prototypes/oracle-upper-bound/tools/run-set.ts
node --experimental-strip-types research/v3/prototypes/oracle-upper-bound/tools/run-arm-b.ts
node --experimental-strip-types research/v3/prototypes/oracle-upper-bound/tools/stage-round.ts
```

One process at a time. `run-arm-b.ts` shells out to Arm B's own `tools/run-one.ts` in Arm B's
worktree and writes nothing there.
