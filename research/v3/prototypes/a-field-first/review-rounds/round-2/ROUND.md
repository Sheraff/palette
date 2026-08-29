# Arm A — round 2 (shared draw `research/v3/phase-3/rounds/round-2/covers.txt`)

**Kind:** calibration (single palette per cover, grade 1–4, veto, free note). **Items:** 8, in the
shared list's order. **Candidate:** `a-field-first-0.4.1` at `b2f349ab` — round 1's v0.2.0 plus the
`surface-from-family` ladder state (`../../STATE.md` "Milestone 5"); the pixel partition and the
population representative are off (both measured worse). **Not tuned on these covers.** Disclosure:
covers 5, 6, 7 (`…731ca`, `…5744f`, `…b2cca1`) are no-field covers that appeared in the retreat
*diagnostics* (pre-registrations 2–4, `measurements/retreat-test-*.jsonl`) as probes outside the
round-1 list; no constant was set from them and the retreat rule they ship under is the one
those experiments left in place (read the remainder).

## The question this round answers

Returning covers: did anything move on the two unacceptables and the weak from round 1? Fresh
covers: how does the field-first design read on no-field covers (5–7 publish the remainder's
colour as ground) and on a large illustration (8).

## Expectations per cover, written before release

| # | cover | published (bg / sf / fg / ac) | expectation |
|---|---|---|---|
| 1 | `…46be9b20` returning (unacceptable) | `#8d8cc8` / same (collapsed) / `#00bcfa` / `#7f7ca7`, flat | **Unchanged from round 1.** The surface-from-family state did not fire: no eligible family ≥ 2% is distinct from the lilac. Same grade expected unless the note explains the round-1 verdict. |
| 2 | `…369bb7b9` returning (unacceptable) | `#000000` / `#14100d` / `#77543e` / same (collapsed) | **Unchanged.** Accent collapse: the only bar-distinct family (`#0f0f0d`) is refused by the accent conjunction over the near-black field — the contract's floor, not this arm's. |
| 3 | `…0d9b8c5` returning (weak) | `#fdfad9` / `#f3bbd4` / `#494949` / `#734838`, flat | **Unchanged.** |
| 4 | `…787b17bb1` fresh | `#373c35` / `#394038` / `#9a866d` / `#3a5544`, gradient | The two greens named "Thicket" are 1.0–1.1× the bar apart — a margins datum if the note says "same colour". |
| 5 | `…880731ca` fresh (no-field) | `#896d55` / `#736660` / `#fafbf6` / `#ab7e5d`, flat | Ground from the remainder read; surface from a family (`surface-from-family` fired). |
| 6 | `…4a5744f` fresh (no-field) | `#272729` / `#2a2a2c` / `#dddddd` / `#9f9f9f`, flat | Ground from the remainder read; surface from a family at ~1× the bar ("Lead" twice) — the near-black pair class; a "same colour" note here is the near-black bar strike the campaign already counts four of. |
| 7 | `…3cb2cca1` fresh (no-field) | `#6d5950` / same / `#9a6b63` / same, flat | Double collapse: no family distinct enough for either seat; the reviewer's "misses identity" class if the artwork has more. |
| 8 | `…5c09139` fresh (1500² illustration) | `#f9ec2c` / `#ee5f94` / `#191b03` / `#403e05`, flat | Two-block field (yellow/pink), dark olive figure roles. |

## What happens on each outcome

- Returning covers unchanged in grade **with a note** → the note names the class; the fix goes
  where it says (cover 1: ground read vs collapsed surface; cover 2: the accent floor).
- Covers 5–7: a "not the background" note → the remainder read is wrong on that class and the
  no-field ground needs a partition none of pre-registrations 2–4 delivered (open design item).
- Cover 6/4: "same colour" notes → near-black / low-chroma margin strikes, filed upward.
- Cover 7: "missing X" → the accent floor or eligibility refused a family; the trace on that cover
  is re-read before anything moves.

## Staging facts

- Run: `data/devloop/runs/a-field-first-round-2-20260829T202419746Z.jsonl` (8 ok). Hard mode I3 8/8,
  I4 8/8. Payload built by `build-payload.ts`, validated by `check.ts` (28/28, `STAGING.md`).
- Served-name notes: "Thicket" and "Lead" each name two different hexes (items 4 and 6).
