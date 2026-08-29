# Arm B — round 1 (shared draw `research/v3/phase-3/rounds/round-1/covers.txt`, commit e2035da9)

**Kind:** calibration (single palette per cover, grade 1–4, veto, free note). **Items:** 8, in the
shared list's order. **Candidate:** `b-tree-first-0.1.0-m1` at `bc5ce47e` — three trees of shapes,
persistence-at-the-bar retention, pigments, majority-descent canvas, robust-fit field form, shape
marks + P2's text detector, T1–T6 seating, bounded discovery at 1024 (`../../STATE.md`).
**Not tuned on these covers:** no constant was set or moved after running them; the diagnostics
below were read only to write the expectations.

## The question this round answers

Does a tree-of-shapes substrate with the election replaced by a whole-palette seating read the
reviewer's field cases and figure colours better than P2 did — and where does the residual
instability the seating inherits actually show?

## Expectations per cover, written before release

| # | cover | published (bg / surface / fg / accent) | expectation |
|---|---|---|---|
| 1 | `…46be9b20` face-as-background probe | `#fce8cf` / collapsed / `#000000` / `#000400`, flat | **Expected to fail the field seat**: majority descent walked 101 steps into nested enclosed shapes and stopped on a beige region (explained fraction 0.01), which is plausibly the face the reviewer named ("Sushi Rice beige is the face"). The enclosure rule was meant to pass through frames, not into figures — a design defect to fix on other covers (milestone 2), not on this one. Accent `#000400` is a near-twin of the black foreground (T6-decided); expect "indistinguishable". |
| 2 | `…90bed1b2` face-as-background probe | `#01913a` / collapsed / `#080000` / `#71ceb3`, flat | The pink face is **not** published; green field, near-black foreground, mint accent. If the reviewer wanted white type here (their earlier note), the foreground is the miss. |
| 3 | `…0d9b8c5` false-gradient probe | `#fefcd6` / `#f5bad6` / `#000204` / `#000000`, two-block, no gradient | No gradient published (correct direction on this probe). Foreground and accent are two blacks a bar apart — the near-black split; expect "two shades of black" or an accent complaint. |
| 4 | `…9021f65e` missed-gradient probe | `#fce4e2` → `#eecccd` ramp / `#1e1a19` / `#000005` | A gradient **is** published (explained 0.74, continuous). Same near-black twin risk on fg/accent. |
| 5 | `…ce89fe0c` fresh | `#d3cdcf` / collapsed / `#381f25` / `#4b343a`, flat | Overfit watch. |
| 6 | `…04efb995` fresh | `#050505` / collapsed / `#3f3f3f` / `#626262`, flat | Near-black field with grey figure roles; collapse on a dark field. |
| 7 | `…369bb7b9` fresh | `#c18c48` / collapsed / `#010000` / `#546167`, flat | Descent again walked 103 steps — the same class as item 1; the background may be an enclosed region rather than the ground. |
| 8 | `…a17e8f81f` fresh | `#131112` / `#161417` / `#fffeff` / `#2a302c`, two-block | Two near-black blocks as bg/surface (one bar apart); white foreground. Expect "surface is the same colour as the background". |

**Pattern the round should confirm or deny:** the seating decided by T6 (packed RGB) on 4/8 covers
and by T4/T5 on the rest — T3 never decided (build review's prediction). If the near-black twins
draw complaints on 3, 4, 8, the accent/surface seats need a margin rung above the bar, which the
design has none of by construction.

## What happens on each outcome

- Items 1/7 background graded wrong → the descent rule is the defect (already diagnosed from the
  step count); fix = descend only through shapes whose own pixels are a thin frame (own-area /
  shape-area small) rather than any enclosed majority child, measured on coverage-set-1 and the
  demo set, never on these covers.
- "Two shades of black" on 3/4/8 → record as the near-black bar strike (upward packet); the
  seating gets a margin level only if the reviewer's notes price it.
- Foreground-should-be-type notes → check whether the text group licensed that pigment (T2 fired
  on 0/8 here because every figure pigment was licensed — the licensing is too broad and is
  milestone-2 work).
- Fresh covers: complaint classes logged as classes.

## Staging facts

- Run: `data/devloop/runs/b-tree-first-round-1-20260829T170558255Z.jsonl` (8 ok, 0 failed).
- Hard-mode contract with source support: 8/8 pass (`diagnostics.jsonl`).
- Payload: `items.json` + `render-data.json`; `check.ts` battery in `STAGING.md` (ALL CHECKS
  PASSED; leak scan clean incl. Arm B tokens). Served-name notes: "Pitch Black" on items 1, 3, 7
  over two hexes; "Iron Black" over two hexes on item 8.
- Per-item wall times under a loaded machine (0.5–33 s), not quoted.
