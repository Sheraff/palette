# Upper-bound experiment — pairwise round `pair-035` (10 items)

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
| `…880731ca` | #a77955 / #a77955 / #fdfdfd / #283b5c | #ac8b6a / #ac8b6a / #11110f / #29261f | flat / flat | fg: **text** (display-text, words); accent: **subject** (camel, face, goddess) | **yes** |
| `…44a5744f` | #8c8c8e / #dadada / #020202 / #000000 | #050505 / #050505 / #222224 / #636365 | ramp / flat | fg: fallback-no-text-pigment; accent: **subject** (face, glass, men) | **yes** |
| `…3cb2cca1` | #ead2ce / #ead2ce / #330205 / #59070d | #690d12 / #690d12 / #180002 / #d8cac7 | flat / flat | fg: fallback-no-text-pigment; accent: **subject** (dress, face, hair) | **yes** |
| `…a5c09139` | #f6e928 / #ed6094 / #191d02 / #191d02 | #f6e928 / #ed6094 / #050500 / #050500 | two-block / two-block | fg: **text** (letter); accent: collapsed | no |
| `…70ff47b6` | #df6719 / #df6719 / #adb2ac / #050706 | #d85715 / #d85715 / #525044 / #3b3b31 | flat / flat | fg: **text** (letter, words); accent: **subject** (face, people, person) | **yes** |
| `…90a2af26` | #cbcacf / #dad9de / #4a240d / #454442 | #dddce1 / #dddce1 / #5d5d5d / #e5e4e9 | ramp / flat | fg: fallback-text-infeasible; accent: **subject** (airplane) | **yes** |
| `…279e9184` | #cecece / #cecece / #fd099f / #003e5f | #cecece / #f8f8f8 / #03092b / #a4a4a4 | flat / two-block | fg: **text** (letter, words); accent: **subject** (face, hair, necklace) | **yes** |
| `…8d58e0af` | #57605d / #57605d / #fcfefd / #e0d0db | #555e5b / #555e5b / #514d42 / #aaa8ad | flat / flat | fg: **text** (letter); accent: **subject** (chair, pane, radiator) | **yes** |
| `…b967964d` | #f2f2f2 / #ebebeb / #de5356 / #de5356 | #f1f1f1 / #f1f1f1 / #8b9558 / #c8c7cf | two-block / flat | fg: fallback-no-text-pigment; accent: collapsed | **yes** |
| `…798808bf` | #171c20 / #13181c / #cfe2e9 / #cfe2e9 | #1a1f23 / #171c20 / #cee1e8 / #e8fdff | two-block / two-block | fg: **text** (letter); accent: collapsed | **yes** |

## Staging facts

- Both sides run on every item; the oracle side is hard-mode validated with source support.
- `fg: fallback-*` marks the text-leak fallback to Arm B's rule; the count is in `../../STATE.md`.
- Per-cover diagnostics, including the residual fraction and what the fit explained:
  `measurements/phase3-1-set.jsonl`.
