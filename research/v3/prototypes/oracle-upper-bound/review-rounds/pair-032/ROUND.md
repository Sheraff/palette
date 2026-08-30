# Upper-bound experiment — pairwise round `pair-032` (10 items)

**Staged, not pushed.** Payload: `items.json`, in the review server's push schema
(`research/v3/src/review-server/README.md`, "Pushing a batch"). `itemId` is the artwork stem;
`variantId` appears only in the payload and is hidden by the server's per-batch salt.

**Kind:** pairwise, `purpose: "mechanism"` — the round tests a mechanism, not a candidate for
integration.

## Sides

| side | what it is |
|---|---|
| `oracle-upper-bound-0.2.0` | this arm, at `091061dd` (dirty). Given the dev-time oracle's SAM masks and VLM labels; **dev-time only, ships nothing**. |
| `b-tree-first-0.2.0` | Arm B's own default, unmodified, run in its own worktree at `8bd84622` (dirty: `data/honesty/*` and `measurements/surface-census.jsonl` only — nothing under `prototypes/b-tree-first/src/`). |

Both sides use the same contract machinery — feasibility, the relaxation ladder, exact-pixel
publication and hard-mode validation are Arm B's code, copied into this arm with `PROVENANCE:`
headers. A difference between the two palettes on one cover is a difference in **evidence**, not in
machinery.

## The claim under test — corrected 2026-08-30, and this is not the claim the first staging carried

The first version of this arm assumed the residual **was** the background and read its colour. That
is ruling **R-3**, and `oracle/sam/RESIDUAL_PURITY_VERDICT.md` measured it and did **not adopt** it,
twice: stratum-reweighted pure-field **0.24** (round 1) and **0.40–0.56** (round 2) against a
pre-registered **0.75** bar, the reviewer describing a typical residual as *"mostly field with a
flame/caption left in it"*. The claim staged here is the narrower, genuinely new one:

> **With the figure removed, does the existing field reader find the ground?**

So the masks are used to **subtract** (subject, text, badge), and **Arm B's own field reader** — the
robust Tukey fit, the flat / two-block / ramp decision, the bg and surface picks — runs on what is
left. Nothing in this arm asserts that a residual pixel is field: the fit decides, and its
rejections are what `isFigure` reads. Measured over the 30-cover set, the fit explains a **mean
50.7%** of the residual, so roughly half of what survives subtraction is still figure to the
machinery that has to publish.

**Reading the "fit explained N%" column:** a low number is not a failure. On a hard-edged two-colour
field an affine surface explains almost nothing and Arm B's machinery correctly reads *two-block*
or *flat* from pigment areas instead. The number matters on the covers that publish a **ramp**.

## The pre-registered bars

**The brief's bar cannot be evaluated as written.** It reads: *oracle side preferred on ≥ 2/3 of
items where Arm B was weak/unacceptable in rounds 1–2.* Measured: **0 of the 13 round-1/round-2
covers carry SAM masks**, and only 1 of the 35 Phase-2 covers the reviewer has commented on does
(`…76a6b67d`, in `pair-033`). The covers carrying the *face-as-field* and *label-logo* complaints
have no masks; they are listed as "needs masks" in `../../STATE.md`. A fourth batch `pair-034` is
reserved for them and will be staged when `data/sam/sam-phase3-1-allnouns.jsonl` exists.

Bars for this round, on the class-analogue question, pre-registered before release:

- **Primary:** the oracle side is preferred on **≥ 2/3 of items across the three batches** (≥ 20 of
  29). Below that, perfect object information does not buy right role assignment.
- **Secondary, and it carries the diagnosis:** on the **21 items whose foreground came from a text
  mask**, the oracle is preferred on ≥ 2/3. If the primary bar fails and this one passes, object
  perception fixes the *foreground* and the field complaints have another cause.
- **The field bar, which is what correction 1 makes askable:** on items where the two sides disagree
  about the **background**, the oracle side is preferred on ≥ 2/3. That is the direct test of "with
  the figure removed, the existing field reader finds the ground".
- **Falsifier:** oracle preferred on **< 1/2** of items ⇒ the hypothesis is refused for this corpus
  and the plain-code arms should stop reaching for object perception.

## Items

| # | cover | class | oracle (bg / sf / fg / ac) | Arm B (bg / sf / fg / ac) | which mask decided what |
|---|---|---|---|---|---|
| 1 | `…619788f1` | flat-graphic | #640405 / #8d0100 / #fdfdfd / #fdfdfd | #640405 / #8d0100 / #bc0203 / #1907d5 | bg/sf: field reader on 94% residual, fit explained 81% of it, form ramp; fg: **text** (letter, words); accent: collapsed — no eligible subject colour |
| 2 | `…73d1a8b2` | flat-graphic | #3d0b28 / #444243 / #8e395a / #5a3e4a | #3d0b28 / #424242 / #876075 / #624861 | bg/sf: field reader on 95% residual, fit explained 81% of it, form ramp; fg: no text colour survived — Arm B's rule, from the subject; accent: **subject** (person) |
| 3 | `…ba08f5a1` | flat-graphic | #cccccc / #000000 / #dddddd / #dddddd | #cccccc / #000000 / #ffffff / #dcdcdc | bg/sf: field reader on 100% residual, fit explained 58% of it, form two-block; fg: no text colour survived — Arm B's rule, from the residual; accent: collapsed — no eligible subject colour |
| 4 | `…6e2b1a61` | mixed | #bfbbba / #bfbbba / #aaa9a5 / #000000 | #bbbab8 / #bbbab8 / #1b1a16 / #0f0607 | bg/sf: field reader on 76% residual, fit explained 35% of it, form flat; fg: **text** (words); accent: **subject** (door, stair, tree) |
| 5 | `…infected` | mixed | #313785 / #313785 / #d64b48 / #51bef7 | #333170 / #333170 / #211845 / #993746 | bg/sf: field reader on 91% residual, fit explained 40% of it, form flat; fg: **text** (display-text, letter, words); accent: **subject** (fishing rod, moon, mushroom) |
| 6 | `…bc1c6916` | photo-subject | #030301 / #030301 / #e2956b / #f1b18d | #040500 / #040500 / #e6e1dd / #403f3a | bg/sf: field reader on 46% residual, fit explained 17% of it, form flat; fg: no text colour survived — Arm B's rule, from the subject; accent: **subject** (chain, face, hat) |
| 7 | `…dd4ad461` | photo-subject | #fcfcfc / #fcfcfc / #cc1819 / #0d0d0d | #fcfcfc / #fcfcfc / #000000 / #0d0d0d | bg/sf: field reader on 67% residual, fit explained 89% of it, form flat; fg: **text** (letter); accent: **subject** (face, guitar, man) |
| 8 | `…01c16db8` | photo-subject | #7fbaf6 / #7fbaf6 / #f5f2ed / #0a0c18 | #7eb9f5 / #7eb9f5 / #010010 / #000000 | bg/sf: field reader on 44% residual, fit explained 85% of it, form flat; fg: **text** (cjk-script); accent: **subject** (face, hair, shoulder) |
| 9 | `…c4d81e13` | text-dominant | #d0baa2 / #eaddcc / #aba575 / #aba575 | #cfbba3 / #eaddcc / #48341b / #797667 | bg/sf: field reader on 77% residual, fit explained 76% of it, form ramp; fg: **text** (letter); accent: collapsed — no eligible subject colour |
| 10 | `…toxicity` | text-dominant | #b49f8e / #b49f8e / #ebeace / #b48a72 | #b39e8d / #93683b / #1a0a00 / #2a2c2b | bg/sf: field reader on 89% residual, fit explained 25% of it, form flat; fg: **text** (letter, words); accent: **subject** (tower) |

## What is not in this round

- **No `frame` cover, and no frame rule.** SAM sees things and a frame is not a thing: `frame`
  clears the run's calibrated cut on **zero** of the 142 masked covers, so the concept was dropped
  from the design rather than left as code that never runs. **The frame-steals-the-ground class
  stays algorithmic** and this round says nothing about it.
- **The text arm leaks.** 5 of the 30 covers have **zero** text masks above the cut, and the
  foreground falls back to Arm B's rule on **9 of 30** (7 no-text-colour, 2 text-colour-infeasible).
  Every fallback is named in the table, so a foreground complaint can be attributed to the rule or
  to the leak.
- **`images/artofficial.jpg`** (1000x1000) is dropped: Arm B's HEAD default runs out of heap on it,
  so no paired item exists. A finding about Arm B's cost, recorded in `../../STATE.md`.

## Staging facts

- Oracle side: `measurements/oracle-set.jsonl`, 30/30 covers, **0 contract violations** in hard mode
  with source support, ~22 s total in one process. Residual relaxations fired on 0 covers.
- Arm B side: `measurements/arm-b-set.jsonl`, 29/30 (1 out-of-heap), 0 violations on the 29.
- Badge colours (label logo, emblem, sticker, watermark, parental advisory, barcode) take **no**
  seat: 0 items publish one, against 2 in the first staging (`measurements/corrections-diff.md`).
- Nothing was tuned on these covers: no constant was set or moved after running them.
