# Upper-bound experiment — pairwise round `pair-034` (10 items)

**Staged, not pushed.** These are **the covers the experiment wanted and could not have** until the
second SAM run landed: the round-1/round-2 covers both arms failed, and the Phase 2 covers carrying
the face-as-field and label-logo complaints. Masks: `data/sam/sam-phase3-1-allnouns.jsonl` (42 covers, native RLE,
concept-set hash `d49a63c4…`, same calibrated cut as `eval-142`).

Sides, claim, machinery and the reading of every column are identical to `../pair-031/ROUND.md` —
read that file first. `oracle-upper-bound-0.2.0` at `79e91d1a` (dirty) vs `b-tree-first-0.2.0` at
`8bd84622` (dirty: `data/honesty/*` and `measurements/surface-census.jsonl` only).

## Why this batch matters more than `pair-031`..`pair-033`

**The brief's original bar is answerable here and nowhere else.** It reads: *the oracle side
preferred on ≥ 2/3 of the items where Arm B was weak or unacceptable in rounds 1–2.* Every item in
`pair-034` is such a cover. Items in `pair-035` past the round-1/2 list are Phase 2 covers with a
standing written complaint; they answer the same question against an older grade.

## Items

| cover | oracle (bg / sf / fg / ac) | Arm B (bg / sf / fg / ac) | form o / B | which mask decided fg / accent | ground differs from Arm B |
|---|---|---|---|---|---|
| `…46be9b20` | #00bdfd / #00bdfd / #06cafc / #fde9d0 | #00bdfd / #00bdfd / #000000 / #000400 | flat / flat | fg: **text** (display-text, letter); accent: **subject** (face, forehead, hair) | no |
| `…90bed1b2` | #009534 / #009534 / #fefefe / #cca4af | #01913a / #01913a / #71ceb3 / #080000 | flat / flat | fg: **text** (letter); accent: **subject** (face, hair, lip) | **yes** |
| `…369bb7b9` | #000000 / #000000 / #202731 / #161614 | #000000 / #000000 / #4c5051 / #e2dbc9 | flat / flat | fg: fallback-text-infeasible; accent: **subject** (face, head, person) | no |
| `…ebdb3152` | #fefdfb / #fefdfb / #8a817c / #ddcac3 | #fdfcfa / #fdfcfa / #000000 / #141414 | flat / flat | fg: fallback-text-infeasible; accent: **subject** (cube) | **yes** |
| `…e0d9b8c5` | #fefcd6 / #f5bad6 / #6ac7bc / #6ac7bc | #fefcd6 / #f5bad6 / #010200 / #000000 | two-block / two-block | fg: **text** (letter, words); accent: collapsed | no |
| `…9021f65e` | #fce4e2 / #eccccd / #fff1ee / #dbc5ae | #fce4e2 / #eecccd / #757279 / #221c1c | ramp / ramp | fg: **text** (display-text, words); accent: **subject** (book) | **yes** |
| `…ce89fe0c` | #ccc6c6 / #ccc6c6 / #9a8e90 / #7d6d70 | #d3cdcf / #d3cdcf / #381f25 / #4b343a | flat / flat | fg: fallback-no-text-pigment; accent: **subject** (cup, glass, muffin) | **yes** |
| `…04efb995` | #060606 / #060606 / #818181 / #c7c7c7 | #050505 / #050505 / #3f3f3f / #626262 | flat / flat | fg: **text** (display-text, letter); accent: **subject** (switch) | **yes** |
| `…17e8f81f` | #121212 / #121212 / #9775bf / #9775bf | #131112 / #161417 / #fffeff / #2a302c | flat / two-block | fg: fallback-no-text-pigment; accent: collapsed | **yes** |
| `…87b17bb1` | #373c36 / #373c36 / #e6dcd0 / #ab9caf | #373c35 / #373c35 / #7e887d / #434a43 | flat / flat | fg: fallback-no-text-pigment; accent: **subject** (person, sleeve, tartan) | **yes** |

## Staging facts

- Both sides run on every item; the oracle side is hard-mode validated with source support.
- `fg: fallback-*` marks the text-leak fallback to Arm B's rule; the count is in `../../STATE.md`.
- Per-cover diagnostics, including the residual fraction and what the fit explained:
  `measurements/phase3-1-set.jsonl`.
