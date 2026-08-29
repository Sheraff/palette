# cal-028 — decoded (released 2026-08-29T17:12Z; 8 absolute verdicts, no free-text notes)

Mapping: itemId = artwork stem (identity; no private side-shuffle in a calibration round).
Source: `data/review-server/batches.jsonl` (batch `cal-028`, variant `b-tree-first-0.1.0-m1` @ `bc5ce47e`)
joined with `data/warehouse/warehouse.jsonl` verdict rows `v-mten08ku…` … `v-mten1t1y…`.

| # | cover | published (bg / sf / fg / ac) | grade | ROUND.md expectation | reading |
|---|---|---|---|---|---|
| 1 | `…46be9b20` face probe | `#fce8cf` / collapsed / `#000000` / `#000400` flat | **unacceptable** | expected to fail the field seat (descent walked 101 steps to a beige enclosed region) | consistent with the pre-registered branch: descent rule is the defect |
| 2 | `…90bed1b2` face probe | `#01913a` / collapsed / `#080000` / `#71ceb3` flat | acceptable | face not published; fg may be the miss | no note; acceptable |
| 3 | `…d9b8c5` false-gradient probe | `#fefcd6` / `#f5bad6` / `#000204` / `#000000` two-block | weak | no gradient (right direction); fg/accent are two blacks one bar apart | no note; weak — twin seats the likeliest cause, unverified |
| 4 | `…9021f65e` missed-gradient probe | `#fce4e2`→`#eecccd` / `#1e1a19` / `#000005` | acceptable | gradient published | no note; acceptable |
| 5 | `…ce89fe0c` fresh | `#d3cdcf` / collapsed / `#381f25` / `#4b343a` flat | acceptable | overfit watch | acceptable |
| 6 | `…04efb995` fresh | `#050505` / collapsed / `#3f3f3f` / `#626262` flat | weak | dark field, grey figure roles | no note |
| 7 | `…369bb7b9` fresh | `#c18c48` / collapsed / `#010000` / `#546167` flat | **unacceptable** | descent walked 103 steps — same class as item 1 | consistent with the descent branch |
| 8 | `…a17e8f81f` fresh | `#131112` / `#161417` / `#fffeff` / `#2a302c` two-block | **unacceptable** | two near-black blocks as bg/surface, one bar apart | consistent with the near-black twin branch, unverified (no note) |

**Tally:** 0 strong / 3 acceptable / 2 weak / 3 unacceptable. **Zero notes** — every "reading" above
is the pre-registered expectation matched to the grade, not the reviewer's stated reason; complaint
classes are therefore *hypotheses*, not observations.

## Outcome branches (ROUND.md) that fire

- **Descent runaway (items 1, 7 unacceptable):** the branch fires. Fix pre-registered as F3 in
  `STATE.md`; measured on Arm A's frame set and coverage-set-1, never on these covers; the two
  face covers are checked post hoc and reported.
- **Near-black twins (items 3 weak, 8 unacceptable):** no note prices a margin, so per the branch
  the seating gets **no** margin level; recorded as the near-black bar strike (upward packet), with
  item 8 as the strongest instance (bg/surface pair at ~1 bar on a dark field).
- **Foreground-should-be-type:** no note fired it. T2 over-licensing stays a milestone-2 item on
  its own evidence.
- **Fresh covers:** 5 acceptable, 6 weak, 7 unacceptable, 8 unacceptable — no classes can be
  named without notes; item 7 is explained by descent, item 8 by the twin pair.
