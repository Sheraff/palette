# Arm A — round 1 (shared draw `research/v3/phase-3/rounds/round-1/covers.txt`)

**Kind:** calibration (single palette per cover, grade 1–4, veto, free note). **Items:** 8, in the
shared list's order. **Candidate:** `a-field-first-0.2.0` at `dd2c3ab7` — P5's field substrate plus Arm A's figure
stage, bounded-resolution discovery, the geometric no-field retreat and P2's text detector as the
foreground's ink evidence (`../../STATE.md` "Milestone 2", "Milestone 3"). **Not tuned on these covers**: no constant was set or moved after running them;
the two face probes were run only as the pre-registered retreat experiment's probes.

## The question this round answers

Does the field-first design's first real version read the reviewer's two hardest field cases
better than the substrate did, and how do its figure roles read on fresh covers?

## Expectations per cover, written before release

| # | cover | published (bg / surface / fg / accent) | expectation |
|---|---|---|---|
| 1 | `…46be9b20` face-as-background probe | `#8d8cc8` / same (collapsed) / `#00bcfa` / `#7f7ca7`, flat | The geometric retreat moved the background off the face onto the lilac glow behind it; the foreground is the Capri blue the reviewer named. **This is the arm's one designed change on a reviewed complaint.** If the background is still graded wrong, the note tells us whether lilac is "not this artwork's ground" (a colour-read defect) or whether a collapsed surface loses identity (an identity defect). |
| 2 | `…90bed1b2` face-as-background probe | `#05933d` / `#0e7a46` / `#9f8382` / `#065d3b`, gradient | The pink face is not published; green ramp. The text detector puts the muted pink (the "ASMR" type family) in the foreground and the dark green in the accent — the reverse of v0.1. Expect the note to turn on the foreground choice. |
| 3 | `…0d9b8c5` false-gradient probe | `#fdfad9` / `#f3bbd4` / `#494949` / `#734838`, flat | No gradient published (two-block). Foreground is a dark grey text family, accent brown. |
| 4 | `…9021f65e` missed-gradient probe | `#ffe7e2` / `#f2d2d3` / `#a99da1` / `#282627`, gradient | A gradient is published. The text detector picks the mauve family as foreground over the near-black (v0.1 had them the other way round); expect the note to say whether the gradient is the artwork's. |
| 5–8 | fresh | see `items.json` | Overfit watch. Items 6 and 8 collapse the surface on a near-black field; item 7 collapses the accent onto a brown foreground on a black field. |

## What happens on each outcome

- Cover 1 background graded acceptable+ with no field note → the retreat read stands; the 19 other
  retreat covers (`measurements/retreat-test-1.md`) are candidates for a future fresh draw.
  Graded wrong with "not the background" → the region colour read is wrong and pre-registration 3
  targets the colour read, not the geometry.
- Any "colour not in the artwork" note → the family representative lookup (bounded → full
  resolution) is the suspect; check whether the colour was snapped.
- Any "foreground should be the text colour" note → the ink evidence (erosion mortality) missed
  the type; P2's text detector becomes the next graft.
- Gradient complaints in either direction go to the structure decision as named failures with
  their cover; no threshold moves on one note.
- Fresh covers: complaint classes logged as classes.

## Staging facts

- Run: `data/devloop/runs/a-field-first-round-1-20260829T152333754Z.jsonl` (8 ok, 0 failed;
  per-item times taken under machine load ~14, not quoted).
- Hard-mode contract: I3 8/8, I4 8/8 pass; I2/I5 deferred (no source in the scorer).
- Payload: `items.json` + `render-data.json`; `check.ts` battery output in `STAGING.md` (28 of 28 pass).
- Served-name notes: "Iron Black" names two different hexes (items 7, 8).
