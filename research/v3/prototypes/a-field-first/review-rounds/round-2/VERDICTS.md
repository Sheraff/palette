# Arm A — round 2 verdicts (batch `cal-029`)

**Decode.** Calibration round, join by itemId; verified: the served colour-name hex set contains the
role set of `items.json` (v0.4.1 at `b2f349ab`) on 8/8 items. 10 verdict rows dedupe to 8 (autosave).

| # | cover | round 1 | **round 2** | note (verbatim) |
|---|---|---|---|---|
| 1 | `…46be9b20` returning | unacceptable | **unacceptable** | — |
| 2 | `…369bb7b9` returning | unacceptable | **unacceptable** | — |
| 3 | `…0d9b8c5` returning | weak | **weak** | — |
| 4 | `…787b17bb1` fresh | — | **weak** | — |
| 5 | `…880731ca` fresh, no-field, surface-from-family fired | — | **unacceptable** | — |
| 6 | `…4a5744f` fresh, no-field, surface-from-family fired | — | **weak** | — |
| 7 | `…3cb2cca1` fresh, no-field, double collapse | — | **unacceptable** | — |
| 8 | `…5c09139` fresh, 1500² illustration | — | **acceptable** | "accent should be the same color as foreground. There are only 3 colors on that artwork (Lemon, Serenade, Black Forest)" |

**Tally:** 0 strong · 1 acceptable · 3 weak · 4 unacceptable · 0 vetoes. One note.

## Against `ROUND.md`'s branches

- Returning covers 1–3: grades identical to round 1, no notes. Nothing moved and nothing is
  readable; the round-1 reading stands (cover 1: ground read or collapsed surface, undecidable;
  cover 2: the accent floor, contract-owned).
- Covers 5 and 7 (no-field, ground = the remainder read): both **unacceptable**, no notes. Cover
  6 (same class) weak. Three no-field covers, three poor grades: consistent with "the remainder
  read is not this artwork's ground", which is what pre-registrations 2–4 failed to replace — but
  without notes it is a grade pattern on n=3, not a class.
- Cover 8: **the one readable fact.** Published fg `#191b03` ("Black Forest") and accent `#403e05`
  ("Black Forest" too, by name); the reviewer says they are one colour and the artwork has three
  (yellow, pink, black). Measured: OKLab distance **0.1448** = 9.6× the dark-saturated same-colour bar (0.01502)
  and **1.95×** the contract's fg↔accent separation (0.0744, `[INHERITED]`), |APCA| between them 8.7.
  Contract-legal on every clause; the reviewer reads it as a twin. This is the "two shades where
  the artwork has one" class and a **margin datum**: the fg↔accent pair is graded as one colour at
  ~2× the separation constant and ~10× the same-colour bar — the widest "same colour" call on
  record in this arm, and evidence that the artwork's own colour count, not any distance, is what
  the reviewer is reading.

## Complaint classes (this round)

- Twin fg/accent shades on a three-colour artwork (cover 8) — 1 note, the round's only class.
- Poor grades without notes on the three no-field covers (5, 6, 7) — pattern, not a class.

## What changes next

Nothing on one note (no threshold moves on one datum). Filed: (i) the fg↔accent separation
datum (0.1448 read as "same colour") goes upward with the margins bracket; (ii) the design item
the note names — *the palette's colour count should mirror the artwork's* — is the GRAFT_INVENTORY
reframing, and the structural answer that fits this arm is to give the accent seat a **collapse
preference when the best accent family is not a different colour of the artwork from the
foreground** (a mode-connectivity or family-mirror test), rather than a wider hand-set distance.
Not built; to be pre-registered against covers outside the round lists before it is.
