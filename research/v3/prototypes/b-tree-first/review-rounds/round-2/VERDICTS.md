# cal-030 — decoded (8 absolute verdicts, no free-text notes; itemId = artwork stem)

Source: `data/warehouse/warehouse.jsonl` rows `v-mteu4qc5…` … `v-mteu5d2f…`, batch `cal-030`,
variant `b-tree-first-0.1.0-m1` @ `ca6f84a3`.

| # | cover | published (bg / sf / fg / ac) | round 1 | **round 2** | ROUND.md expectation → reading |
|---|---|---|---|---|---|
| 1 | `…46be9b20` returning | `#00bdfd` / collapsed / `#000000` / `#000400` flat | unacceptable | **unacceptable** | the blue frame as background; expectation said "if unacceptable, the frame class is confirmed as the next field defect" → **fires** (no note to say which seat) |
| 2 | `…369bb7b9` returning | `#000000` / collapsed / `#4c5051` / `#e2dbc9` flat | unacceptable | **unacceptable** | descent fixed, field now black — still unacceptable; the reading "field seat right this time" is **not** confirmed (no note; could be field or the grey fg) |
| 3 | `…d9b8c5` returning | `#fefcd6` / `#f5bad6` / `#010200` / `#000000` two-block | weak | **weak** | unchanged reading, unchanged grade — consistent |
| 4 | `…787b17bb1` fresh | `#373c35` / collapsed / `#7e887d` / `#434a43` flat | — | **unacceptable** | |
| 5 | `…71880731ca` fresh | `#ac8b6a` / collapsed / `#11110f` / `#29261f` flat | — | **unacceptable** | |
| 6 | `…cd44a5744f` fresh | `#050505` / collapsed / `#222224` / `#636365` flat | — | **unacceptable** | legibility note expected; none written |
| 7 | `…643cb2cca1` fresh | `#690d12` / collapsed / `#180002` / `#d8cac7` flat | — | **unacceptable** | |
| 8 | `…a5c09139` fresh 1500² | `#f6e928` / `#ed6094` / `#050500` / collapsed two-block | — | **strong** | the post-snap accent collapse drew no complaint |

**Tally:** 1 strong / 0 acceptable / 1 weak / 6 unacceptable. Round 1 was 0/3/2/3. **Zero notes**
again — every reading below is grade-pattern inference, not the reviewer's stated reason.

## What the grades say without notes

- **Every unacceptable cover (6/6) is a flat field with the surface collapsed onto one pigment;
  the one strong is the only cover with a real two-block field; the weak is the other two-block.**
  On the coverage set this arm collapses the surface on 161/220. That is the pattern to act on.
- The returning covers did not move: fixing the descent runaway on 1 and 2 changed the published
  background (face → frame; nested region → black) without changing the grade.
- Item 8 is the I3 post-snap guard's first judged instance: strong.

## Branches that fire (ROUND.md)

- **"Surface asked for on ≥ 3 collapsed covers"** — fires by grade pattern (6/6 collapsed
  unacceptable). Action per the branch: **measure** the extensive threshold's collateral on
  coverage-set-1 (`tools/surface-census.ts`: per cover, the canvas pigments' area shares) before
  moving anything. No constant moves on this round.
- **Item 1 frame** — fires; the "interior as union of children" census is the next design step.
- **Near-black twins** (items 1, 3) — no note; recorded, no margin level.

## Amendment check (2026-08-29T22:31Z)

Re-read after the "cal-030 amended" signal: `warehouse status` reports 14 amendments in the file,
all dated 2026-08-03/04; **no amendment references any cal-030 verdict id** (`v-mteu4qc5…` …
`v-mteu5d2f…` each appear exactly once), and every cal-030 verdict row still carries an empty
comment. So as of this read there are **no notes on cal-030**. If the reviewer's comments were
entered in the UI after 22:31Z they will land as amendments and this section is re-run.

The only text on these covers in the warehouse is in **cal-029** (a different arm's palettes for
the same shared draw, released 20:30:22Z) — item `…a5c09139`, that batch's verdict comment,
verbatim: *"accent should be the same color as foreground. There are only 3 colors on that
artwork (Lemon, Serenade, Black Forest)"*. Recorded here as a **cover fact** (the artwork has
three colours; the accent belongs with the foreground), not as a verdict on this arm's palette —
cross-arm evidence is the main tier's to weigh. It is consistent with this arm's item 8 (accent
collapsed onto the foreground, graded strong).
