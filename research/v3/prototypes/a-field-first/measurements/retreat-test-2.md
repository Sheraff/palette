# Retreat experiment 2 — result (2026-08-29): geometry has nothing to discriminate on no-field covers

Pre-registration: `../STATE.md` §"Pre-registration 3". Data: `retreat-test-2.jsonl`. Runner:
`../retreat-test-2.ts`. Probes: the 18 retreat covers outside the round-1 list
(`data/devloop/sets/retreat-probe-2.txt`) + the two face covers (beige reported, never used).

## Q1: FAILS — 0 of 19 proper-part choices

On every retreat cover the unexplained remainder is **one 4-connected piece covering 92–100% of the
image** (`remainderArea` 0.917–1.0, one piece ≥ 0.5% in 15/19, two to four in the rest, the extra
ones being the unaccepted attempts). There is nothing for reach/thickness/enclosure to choose
between: RG-pieces picks the same remainder R-remainder reads, on 19/19 covers, with identical or
bar-identical colour (`#8d8cc8` vs `#8b91cd` on the beige cover is the same read on a different
discovery fit).

## What this says

When P5's fit accepts no component, it has rejected the whole picture, so "the fit-rejected
structure" is not structure — it is the image. A geometric ground choice needs a partition the fit
did not make. The two honest routes, neither taken here:

1. **Colour-partition the remainder first, then choose by geometry** — i.e. run the figure
   stage's family grouping on the remainder and pick the ground among families by reach/thickness
   (the family that touches the border and is thick is the ground; the enclosed thick family is
   the face). This is a genuine pre-registration 4 candidate and the first one where the geometry
   would have candidates to work on.
2. Accept that no-field covers (19/250 here, 7.6%) publish the remainder's robust colour, and let
   the reviewer grade that on fresh draws.

Route 1 is what pre-registration 1's rules were *meant* to run on, and pre-registration 1 ran them
on P5's accepted components instead. Recorded; not built in this milestone.

## Control

The pink-face cover (`…90bed1b2`, retreat does not fire) has a 35%-area remainder in which the
piece rule picks a green piece (`#007b45`, reach 0.11, thickness 0.05) — the same family v0.2.0
publishes as the ground via the accepted component. No change.
