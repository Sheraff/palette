# Foreground instability attribution (v0.2.0, robustness-v0.2 disagreements) — 2026-08-29

Runner `../attribute-fg.ts`; data `fg-attribution-1.jsonl`; n = 256 trials where the foreground
moved (130 rendition pairs, 126 perturbations). Both sides re-run; classes per the P2 autopsy pattern.

| class | n | share |
|---|---|---|
| (a) partition — the winning family exists on one side only (no eligible family within `sameColorBar`) | **214** | **83.6%** |
| (a-elig) — exists on the other side but ineligible (span/mass flip) | 6 | 2.3% |
| (b) order — both families exist and are feasible on both sides; the order named a different one | 28 | 10.9% |
| (c) feasibility — state differs (1) or the floor refuses the other side's foreground (1) | 2 | 0.8% |
| escape on one side | 6 | 2.3% |

By kind: rendition pairs 121/130 (a), 3 (b); perturbations 93/126 (a), 25 (b). The field pair
itself moved on 108/256 of these trials. Of the 28 order flips, only 3 had the text-shaped flag
differ across sides — the text detector is not the flipping key; legibility/mass are.

**Reading.** The instability is in the **family partition**, not the order and not the floor.
The family's identity is its leader (the most massive mark region's representative) and the
partition is leader linkage in descending mass order over P5's mark regions, whose own churn is
~39–46% (P5 measured). A region appearing, vanishing or changing representative re-seeds the
linkage and the family that wins on one side does not exist on the other. The fix belongs in the
partition: (i) a representative that is a statistic of the family's pixels rather than of its
leader region, and (ii) linkage over a stable population (all residual pixels binned) rather than
over region leaders — exactly the two objections the build review raised against leader linkage.
