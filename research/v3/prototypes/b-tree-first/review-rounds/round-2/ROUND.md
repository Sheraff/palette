# Arm B — round 2 (shared draw `research/v3/phase-3/rounds/round-2/covers.txt`, commit 843b0be2)

**Kind:** calibration, 8 items in the shared list's order. **Candidate:** `b-tree-first-0.1.0-m1`
at `ca6f84a3` — round-1's pipeline plus the F3 descent fix (retained-patch ground stop), marks
clustering over distinct triples (rule unchanged), T2 licensing narrowed to text-group members,
and the post-snap collapse guard (I3). **Not tuned on these covers:** no constant was set or moved
after running them; the diagnostics were read only to write the expectations.

## The question this round answers

Do the three returning covers move for the reasons pre-registered after round 1 (descent runaway
on 1 and 7; near-black twin seats on 3), and how do the figure seats read on fresh covers now that
T2 licenses only text-group members?

## Expectations per cover, written before release

| # | cover | published (bg / surface / fg / accent) | expectation |
|---|---|---|---|
| 1 | `…46be9b20` returning (r1 unacceptable) | `#00bdfd` / collapsed / `#000000` / `#000400`, flat | Descent no longer walks into the face (0 steps). The background is now the **blue frame** around the picture — Arm A's census names this cover's frame at 15% share, reach 1.0. Expect "the background is the frame, not the ground" or an identity complaint; the fg/accent are a near-black pair one bar apart (T6-decided). If graded ≥ acceptable, the frame reading is tolerable on this cover; if unacceptable, the frame class is confirmed as the next field defect. |
| 2 | `…369bb7b9` returning (r1 unacceptable) | `#000000` / collapsed / `#4c5051` / `#e2dbc9`, flat | Descent 0 steps; black field with a grey foreground and a parchment accent. Expect the field seat to be right this time; the grey fg is the likely note. |
| 3 | `…d9b8c5` returning (r1 weak) | `#fefcd6` / `#f5bad6` / `#010200` / `#000000`, two-block | Unchanged reading; fg/accent still two blacks one bar apart. Expect the same grade — this cover prices the near-black twin class, not any change. |
| 4 | `…787b17bb1` fresh | `#373c35` / collapsed / `#7e887d` / `#434a43`, flat | Dark olive field, grey-green fg; accent close to the field in hue. |
| 5 | `…71880731ca` fresh | `#ac8b6a` / collapsed / `#11110f` / `#29261f`, flat | Tan field, two dark figure seats. |
| 6 | `…7cd44a5744f` fresh | `#050505` / collapsed / `#222224` / `#636365`, flat | Near-black field, dark fg (`#222224` on `#050505` clears the floor but is dim), grey accent. Expect a legibility note. |
| 7 | `…643cb2cca1` fresh | `#690d12` / collapsed / `#180002` / `#d8cac7`, flat | Dark red field, near-black fg, off-white accent. |
| 8 | `…a5c09139` fresh 1500² | `#f6e928` / `#ed6094` / `#050500` / collapsed, two-block | Yellow/pink two-block, black fg, accent collapsed by the post-snap guard (its native snap landed inside the fg's bar). Expect either "fine" or "the accent should be a second colour" — this is the I3 guard's first judged instance. |

Surface collapsed on 6/8 — the field form read most fields as one pigment; if the reviewer asks
for surfaces on several of these, the two-block/flat rule's extensive requirement (0.1) is the
suspect.

## What happens on each outcome

- Item 1 unacceptable with a frame note → the frame class is confirmed as the field defect; the
  "interior as union of children" census (STATE.md) is the next design step, measured on Arm A's
  frame set and coverage-set-1, not on this cover.
- Items 1/3 near-black twin notes → recorded as bar strikes; a margin level is added only if a
  note prices it.
- Surface asked for on ≥ 3 collapsed covers → measure the extensive threshold's collateral on
  coverage-set-1 before moving anything.
- Item 8 accent complaint → the guard collapsed correctly per contract; the seating should have
  chosen a different accent — the snap changes the candidate, so feasibility must be re-checked
  natively before seating (design item).

## Staging facts

- Run: `data/devloop/runs/b-tree-first-round-2-20260829T202420065Z.jsonl` (8 ok, 0 failed).
- Hard-mode contract with source support: 8/8 (`diagnostics.jsonl`).
- `check.ts` battery: ALL CHECKS PASSED (`STAGING.md`); leak scan clean. Served-name notes:
  "Pitch Black" on items 1–3 (same hex `#000000`).
