# Ground-test experiment 1 — result (2026-08-29)

Pre-registration: `../STATE.md` §"Pre-registration 1". Data: `ground-test-1.jsonl` (per component:
reach, thickness, enclosure, girth, seed colour, P5 gates), summary `ground-test-1.summary.txt`.
Runner: `../ground-test.ts`. Bars were fixed before the run and were not moved.

## Outcome: branch 3 — neither rule is adopted

| probe | R0 (P5) | R1 reach×thickness (T=1/8, reach≥0.05) | R2 enclosure+girth (G=0.15) |
|---|---|---|---|
| beige face `…46be9b20` (640²) | **no component** — P5 *retreats*; v0.0 publishes bg = surface = `#fae8d0` (the face) from the retreat's highest-field-mass triple | nothing to pick (only an extensive, non-smooth attempt: the blue border band `#03befc`, reach 1.0, thickness 0.019) | same |
| pink face `…90bed1b2` (300²) | green `#038846` (v0.0 publishes green bg / green surface; the face `#aa8689` is a non-accepted attempt) | none qualifies (thickness 0.053) | none qualifies (girth 0.112) |
| 6 thick-frame + 2 thin-border covers | R0 picks the frame colour where a frame exists (e.g. `9c44f2…` black, reach 0.999, enclosure 1.0) | picks on 2/8; refuses on 6/8 (thickness < 1/8) | picks on 3/8; refuses on 5/8 (girth < 0.15); where it picks, it picks the same as R0 |
| demo-20 (control) | 19 picks, 1 retreat | picks on 9/19; refuses 10 | picks on 13/19; refuses 6; differs from R0 on 1 (`…94002abc`, picks the larger-inradius sibling) |

**Reading.**

1. **The beige-face defect is not a component-choice defect.** On that cover P5's component
   reading finds no acceptable field at all (one extensive attempt, the blue border, fails the
   *smooth* gate) and retreats to "highest field-mass triple", which is the face. No rule over
   components can fix a cover that has no components. The fix, if there is one, is in the retreat
   path (or in what the component fitter accepts), not in a ground rule.
2. **The pre-registered gates are far too strict for real covers.** `thickness ≥ 1/8 short side`
   is met by 9 of 19 ordinary demo-20 grounds; `girth ≥ 0.15` by 13 of 19. A ground with a
   subject on it has an inradius well below 1/8 (typical 0.03–0.09). As pre-registered, both rules
   refuse to name a ground on roughly half the corpus.
3. **Where R1/R2 do pick, they agree with P5** on every cover but one. The frame class is *not*
   separated by these statistics on this data: a black frame with the picture inside it has reach
   ≈ 1, enclosure ≈ 1 and thickness 0.085 — indistinguishable from a plain dark field with a
   subject on it (`…d8bc25fb…`: reach 1, enclosure 1, thickness 0.247) except by thickness, and
   the thickness of a *frame* (0.085 at 1024²) is inside the range of ordinary grounds.
4. `enclosure` is nearly binary in practice (0 or ~1), as the build review predicted for a flood
   through a thresholded complement.

**What this does and does not say.** It says that reach×thickness and enclosure+girth, at these
bars, over P5's component masks, do not deliver the face or frame separation the proposals
claimed. It does not say the geometric idea is dead: a re-anchored experiment (bars measured from
the corpus distribution of ordinary grounds rather than held) is a legitimate pre-registration 2,
and the beige-face cover needs a different mechanism entirely (retreat path). Neither is done
here; both are open items.
