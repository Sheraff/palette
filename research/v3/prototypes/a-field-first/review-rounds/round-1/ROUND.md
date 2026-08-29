# Arm A — round 1 (shared draw `research/v3/phase-3/rounds/round-1/covers.txt`)

**Kind:** calibration (single palette per cover, grade 1–4, veto, free note). **Items:** 8, in the
shared list's order. **Candidate:** `a-field-first-0.0.0` at `a4eb99b0` — P5 v0.9.2's pipeline
ported verbatim (`PROVENANCE.md`); no Arm-A mechanism has landed yet. **Not tuned on these covers**
(the four probes were never run through this tree before this staging except cover 1 and 2 in the
ground-test diagnostic, which changed no code).

## The question this round answers

A baseline: how the substrate every field-first design shares grades on the shared draw *before*
Arm A's changes (ground test, span-or-mass eligibility, text-led ordering, relaxation ladder,
user-floor re-pick). Round 2 on the same covers measures what those changes bought.

## Expectations per cover, written before release

| # | cover | published (bg / surface / fg / accent) | expectation |
|---|---|---|---|
| 1 | `…46be9b20` face-as-background probe | `#fae8d0` / same (collapsed) / `#01bdfd` / `#7f7ca7`, flat | **Expected to fail the same way as cal-020/026**: the beige face is the background again, from P5's retreat path (no accepted field component on this cover — `measurements/ground-test-1.md`). A weak/unacceptable grade here is the baseline, not news. |
| 2 | `…90bed1b2` face-as-background probe | `#05933d` / `#0e7a46` / `#000000` / `#085f3c`, gradient | The pink face is *not* published; the ground is the green. Expect the grade to turn on whether the green ramp and black text read as this artwork. |
| 3 | `…0d9b8c5` false-gradient probe | `#fdfad9` / `#f3bbd4` / `#000000` / `#69c6bc`, flat | No gradient published — if the reviewer's earlier complaint was a false gradient, this baseline avoids it; the question is whether the cream/pink two-block reading is right. |
| 4 | `…9021f65e` missed-gradient probe | `#ffe7e2` / `#f2d2d3` / `#cfbaa5` / `#847fa7`, gradient | A gradient *is* published here. Expect the note to say whether it is the artwork's gradient. |
| 5–8 | fresh | see `items.json` | No expectation; fresh covers are the overfit watch. Item 6 collapses the accent onto a light foreground over a near-black background; item 8 collapses the surface. |

## What happens on each outcome

- Cover 1 graded weak/unacceptable with a face note → confirms the retreat-path diagnosis; the
  Arm-A fix targets the retreat path (milestone 2), not the component rule.
- Cover 1 graded acceptable+ → the reviewer's earlier complaint does not reproduce on this
  rendition/version; the probe is retired for this arm and the ground-test line is deprioritised.
- Covers 3/4: a gradient complaint in either direction goes to the structure decision (P5's
  t-continuity discriminator) as a named failure with its cover; no threshold is moved on one note.
- Fresh covers: complaint classes are logged as classes; any "colour not locatable in the artwork"
  note goes to the figure-stage rewrite (families + span-or-mass), which is milestone 2 regardless.

## Staging facts

- Run: `data/devloop/runs/a-field-first-round-1-20260829T140058765Z.jsonl` (8 ok, 0 failed).
- Hard-mode contract: I3 8/8, I4 8/8 pass; I2/I5 deferred (no source in the scorer).
- Payload: `items.json` + `render-data.json`, built by `build-payload.ts` from that run; `check.ts`
  is the validation battery (blinding leak scan, parser dry run, render fidelity). Its output is
  in `STAGING.md`.
- Served-name notes (not defects): "Pitch Black" appears on items 2, 3, 7 (all `#000000`); "Fog"
  names two different hexes (items 5, 6); "Iron Black" names two different hexes (items 7, 8).
