# Upper-bound experiment — pairwise round `pair-033` (9 items)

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
| 1 | `…aec707e3` | flat-graphic | #f3eb7c / #f3eb7c / #fdfdfd / #fdfdfd | #f3eb7c / #f3eb7c / #000000 / #000400 | bg/sf: field reader on 96% residual, fit explained 5% of it, form flat; fg: **text** (letter); accent: collapsed — no eligible subject colour |
| 2 | `…374f9f93` | flat-graphic | #000000 / #ed1592 / #feffff / #feffff | #000000 / #ed1592 / #f49600 / #593d0b | bg/sf: field reader on 94% residual, fit explained 0% of it, form two-block; fg: **text** (letter); accent: collapsed — no eligible subject colour |
| 3 | `…76a6b67d` | mixed | #fdd001 / #fafafa / #000000 / #fb0304 | #fdd001 / #fafaf8 / #8c7900 / #000104 | bg/sf: field reader on 90% residual, fit explained 52% of it, form two-block; fg: **text** (display-text, letter); accent: **subject** (splatter, tassel) |
| 4 | `…50d9fa8e` | mixed | #f3ac16 / #eea200 / #41290f / #536200 | #f3ac16 / #eea200 / #2e2214 / #230600 | bg/sf: field reader on 89% residual, fit explained 100% of it, form ramp; fg: **text** (letter, words); accent: **subject** (plant) |
| 5 | `…8ed14132` | photo-subject | #fcfcfc / #fcfcfc / #f3f3f3 / #f3f3f3 | #fcfcfc / #fcfcfc / #f3c7c6 / #72805f | bg/sf: field reader on 63% residual, fit explained 95% of it, form flat; fg: text present but infeasible — Arm B's rule, from the residual; accent: collapsed — no eligible subject colour |
| 6 | `…6bfaa30e` | photo-subject | #0a3a60 / #0a3a60 / #0a030a / #0f50a0 | #0d406b / #0d406b / #100a14 / #080002 | bg/sf: field reader on 70% residual, fit explained 19% of it, form flat; fg: text present but infeasible — Arm B's rule, from the residual; accent: **subject** (cloak, face, flower) |
| 7 | `…dcd87ab5` | photo-subject | #751f20 / #17262d / #fefefe / #fa6153 | #0d313f / #17262b / #e7ecf0 / #7e6f6a | bg/sf: field reader on 87% residual, fit explained 76% of it, form two-block; fg: **text** (letter); accent: **subject** (dress, face, guitar) |
| 8 | `…knuckles` | photo-subject | #9aa7c9 / #9aa7c9 / #dcb0c7 / #7e81ae | #97a1c5 / #97a1c5 / #934471 / #8c7d5c | bg/sf: field reader on 82% residual, fit explained 22% of it, form flat; fg: no text colour survived — Arm B's rule, from the residual; accent: **subject** (face, person) |
| 9 | `…b4e8aba8` | text-dominant | #f6d4a4 / #f6d4a4 / #f8e540 / #d44652 | #f8e540 / #f8e540 / #8e8986 / #585c4e | bg/sf: field reader on 60% residual, fit explained 26% of it, form flat; fg: **text** (letter, words); accent: **subject** (flower) |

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
