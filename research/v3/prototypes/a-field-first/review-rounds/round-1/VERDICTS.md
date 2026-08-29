# Arm A — round 1 verdicts (batch `cal-027`, released 2026-08-29T16:53Z)

**Decode.** Calibration round (one palette per item), so the join is by itemId. Verified: for all 8
items the served `colorNames` hex set equals the role-colour set of `items.json` (item 4 additionally names its interior guide stop, which is also in `items.json`) (v0.2.0 at `dd2c3ab7`).

| # | cover | role | published bg / sf / fg / ac | grade | note |
|---|---|---|---|---|---|
| 1 | `…9646be9b20` | probe:face-as-background | `#8d8cc8` / `#8d8cc8` / `#00bcfa` / `#7f7ca7` F | **unacceptable** | — |
| 2 | `…2590bed1b2` | probe:face-as-background | `#05933d` / `#0e7a46` / `#9f8382` / `#065d3b` G | **weak** | — |
| 3 | `…1ae0d9b8c5` | probe:false-gradient | `#fdfad9` / `#f3bbd4` / `#494949` / `#734838` F | **weak** | — |
| 4 | `…949021f65e` | probe:missed-gradient | `#ffe7e2` / `#f2d2d3` / `#a99da1` / `#282627` G | **weak** | — |
| 5 | `…72ce89fe0c` | fresh | `#e0dcdd` / `#c4bec2` / `#aea4a5` / `#624d52` G | **weak** | — |
| 6 | `…f504efb995` | fresh | `#040605` / `#040605` / `#8e8e8e` / `#afafaf` F | **acceptable** | — |
| 7 | `…55369bb7b9` | fresh | `#000000` / `#14100d` / `#77543e` / `#77543e` F | **unacceptable** | — |
| 8 | `…8a17e8f81f` | fresh | `#121214` / `#121214` / `#9d4d82` / `#8a74bc` F | **acceptable** | — |

**Tally:** 0 strong · 2 acceptable · 4 weak · 2 unacceptable · 0 vetoes. **No item carries a note.**

## Reading against `ROUND.md`'s outcome branches

- Cover 1 (beige face): **unacceptable, no note.** The branch "graded wrong with *not the background*" cannot be told from
  "collapsed surface loses identity" or "lilac is a wrong read" without the note. Recorded as: the retreat read
  (`#8d8cc8`) plus a collapsed surface did not improve the grade over cal-020/026 (acceptable, weak). The probe stays.
- Cover 2 (pink face): weak, no note. Foreground = the muted-pink type family (text detector), accent dark green.
- Covers 3–4 (gradient probes): weak, weak, no notes; neither direction of the gradient decision can be read.
- Fresh 5–8: weak, acceptable, unacceptable, acceptable. Cover 7 (`…369bb7b9`, black field, brown fg with the accent
  collapsed onto it, flat) is the second unacceptable — the only palette in the round with a collapsed accent.

**Complaint classes:** none readable (no notes). What the grades alone support: the field-first substrate without a
note-bearing round gives no per-cover signal; the two unacceptables share nothing structural except that both publish
a collapse (surface on 1, accent on 7). Not a rule; a thing to watch on round 2.

## What changes

Nothing in the algorithm on this evidence. Next round must carry notes to be actionable; the arm's own measurements
(`fg-attribution-1.md`) already name the partition as the instability site, and that is where the next change goes.
