# Arm B — tree-first

Phase 3 arm built from `research/v3/phase-3/proposals/tree-first.md` with the fixes required by
`PROPOSAL_COMPARISON.md` §4 "Arm B" and the two adversarial reviews. Current state, measurements
and pre-registrations: `STATE.md`. Every deviation from the proposal is marked `B-EDIT` in the code.

## Pipeline (`src/candidate.ts`)

1. **Decode** at native resolution (`pipeline.ts`, P2's decoder plus a shared per-pixel OKLab table).
2. **Three trees of shapes** on L, a, b (`tree.ts`, `lanes/`, P2 verbatim).
3. **Retention by persistence** (`retention.ts`): a node is kept when its lane-axis contrast to its
   nearest retained ancestor reaches the pair's regional same-colour bar. No area floor.
4. **Patches** (`patches.ts`): per lane, the own pixels of each retained node; P2's bar-density
   representative (an exact triple).
5. **Pigments** (`pigments.ts`): one artwork colour = patches of any lane linked by colour
   (sorted-edge, leader-anchored, diameter ≤ 2 bars); every pixel owned by exactly one pigment.
6. **Canvas** (`canvas.ts`): majority descent on the L tree, into a child only when it is enclosed
   (bbox touches no edge) and ≥ 0.1 of the image.
7. **Field form** (`field.ts`): robust affine fit (Tukey IRLS, P5's constants) on the canvas pixels →
   ramp / two-block / flat, with background and surface. The gradient boolean is fixed here.
8. **Marks** (`marks.ts`): chain-collapsed retained L shapes below the field size, with interior,
   inradius, thinness and stroke width; P2's text detector (`roles/text.ts`) over them.
9. **Seating** (`seating.ts`): enumerate the contract-feasible (foreground, accent) seatings against
   the fixed field pair and its rendered ramp; choose by T1 stratum → T2 ink → T3 pigment count →
   T4 min persistence → T5 area+ink → T6 packed RGB; relax ramp → two-block → flat → accent collapse
   → escape.
10. **Guide stop** (`gradient/`, P2 verbatim) on a published ramp; **validate** in hard mode with
    source support.

## Known limits (recorded, not hidden)

- Letterboxes are not descended into by the canvas rule (the enclosure test needs all four edges free).
- The near-black same-colour bar splits dark inks into several pigments; marks are read as tree
  shapes precisely so that text still forms (see `marks.ts`), but identity coverage (T3) counts
  those shades as separate pigments.
- T3 rarely decides once the field pair is fixed; the accent seat is mostly T4/T5/T6.
- Cost at 3000² is in the "needs justification" bracket (`measurements/cost.md`).

## Tools

- `tools/run-one.ts <image>` — one cover, full diagnostics and timings.
- `tools/sweep.ts --set <set> --out <jsonl>` — diagnostics sweep with a summary.
- `tools/dump-nodes.ts --set <set> --out <jsonl>` — P2-format node dump (nodes = pigments) for P2's
  reachability falsifier.
- `tools/churn.ts --out <json>` — pre-registered falsifier F1 (pigment churn under dither).

Run from the worktree root, e.g.
`NODE_NO_WARNINGS=1 node --experimental-strip-types research/v3/prototypes/b-tree-first/tools/run-one.ts 00/<hash>.jpg`.
Corpus shards are symlinked into the worktree root (gitignored).
