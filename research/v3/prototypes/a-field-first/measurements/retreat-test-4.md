# Retreat experiment 4 — result (2026-08-29): Arm B's canvas is not a ground on no-field covers

Pre-registration: `../STATE.md` §"Pre-registration 6". Data: `retreat-test-4.jsonl`. Runner
`../retreat-test-4.ts`; port `../src/tree-b/` (provenance `3991a6a4`) + `../src/tree-ground.ts`.
The candidate was **not** wired: the rule was measured as a diagnostic first, and the bar failed.

## Bar: FAILS on the beige-face cover

- `…46be9b20` (beige face): Arm B's canvas node is the **blue frame band** `#00bdfd` (canvas
  pixel share 12.1%, 0 descent steps, `groundBound` because the frame's own retained patch is
  ≥ 0.1 of the image — exactly B's own recorded F3 failure, "the fixed descent stops at the
  interior of a thick frame on 0/6"). The bar says the ground must not be the frame.
- `…90bed1b2` (pink face, control; the retreat does not fire): canvas `#015b38`, a dark green
  (2.1% share) — not the face, but a 2% root band, not a field either.

## The 18 retreat covers

19 rows incl. the beige cover: the canvas colour differs from the remainder read on **19/19**,
and on 17/19 the canvas is a **0.5–3.3% band** (0 descent steps, not ground-bound): majority
descent never starts because no child holds a majority of the root, so the "canvas" is the tree
root's own retained patch — the border-level band of a textured image — and its representative
(`#fdfdfd`, `#df0506`, `#1a2d11`, …) is a sliver of the border, not a ground. Nothing was
eyeballed, per the pre-registration; the pixel shares alone say these are not grounds.

## Frame probes (retreat does not fire; information only)

Canvas = the frame on the two thick-frame covers where the frame's patch is ≥ 0.1 (`…f5b635`
black 47.8%, `…042cce` 44.6%); 0.1–3% bands on the rest.

## Reading

The nesting structure has the same problem here that the fit's rejects had: on no-field covers
(textured, photographic, illustrated) there is no majority child under the root, so the canvas
degenerates to the root band. Not adopted. Four pre-registered attempts at the no-field ground
(2, 3, 4, 6) are now negative: geometry over accepted components, over the remainder, over
bar-sized families, and Arm B's nesting. The remainder read stands, and the class remains the
arm's central open problem.
