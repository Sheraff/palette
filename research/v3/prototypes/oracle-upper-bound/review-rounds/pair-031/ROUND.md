# Upper-bound experiment — pairwise round `pair-031` (10 items)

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
| 1 | `…e02567b1` | flat-graphic | #ffffff / #ffffff / #e9304f / #e9304f | #ffffff / #ffffff / #e61e43 / #000000 | bg/sf: field reader on 98% residual, fit explained 96% of it, form flat; fg: **text** (letter); accent: collapsed — no eligible subject colour |
| 2 | `…b88692d9` | flat-graphic | #e0e1db / #e0e1db / #ccc8af / #ccc8af | #ddded8 / #ddded8 / #0e0d0b / #030000 | bg/sf: field reader on 99% residual, fit explained 23% of it, form flat; fg: **text** (letter); accent: collapsed — no eligible subject colour |
| 3 | `…c95a2222` | flat-graphic | #ffffff / #ffffff / #a3a3a3 / #c5ba9c | #ffffff / #ffffff / #979797 / #1b1a18 | bg/sf: field reader on 96% residual, fit explained 88% of it, form flat; fg: **text** (letter); accent: **subject** (face, microphone, person) |
| 4 | `…0ffcbe42` | mixed | #c9c9c7 / #777870 / #626256 / #626256 | #c9c9c7 / #777870 / #555249 / #3b3b33 | bg/sf: field reader on 93% residual, fit explained 61% of it, form two-block; fg: no text colour survived — Arm B's rule, from the residual; accent: collapsed — no eligible subject colour |
| 5 | `…4c0e525b` | mixed | #557574 / #557574 / #f8f7f3 / #fbf1ac | #537372 / #537372 / #050505 / #000000 | bg/sf: field reader on 76% residual, fit explained 38% of it, form flat; fg: **text** (display-text, letter); accent: **subject** (cross, guitar, shield) |
| 6 | `…326b2ca2` | photo-subject | #111727 / #111727 / #84c0d8 / #65a4c7 | #7cb9d6 / #121828 / #93c3d9 / #cee9f0 | bg/sf: field reader on 78% residual, fit explained 1% of it, form flat; fg: no text colour survived — Arm B's rule, from the residual; accent: **subject** (person, statue) |
| 7 | `…5337f66a` | photo-subject | #1b387c / #1b387c / #a1e5fc / #be9990 | #153777 / #153777 / #02000f / #0c1631 | bg/sf: field reader on 51% residual, fit explained 42% of it, form flat; fg: **text** (display-text, letter, words); accent: **subject** (face, flower, hair) |
| 8 | `…efc360ad` | photo-subject | #000000 / #010101 / #cd1227 / #f22632 | #000000 / #010101 / #696768 / #420e00 | bg/sf: field reader on 75% residual, fit explained 71% of it, form two-block; fg: no text colour survived — Arm B's rule, from the subject; accent: **subject** (face, hood, person) |
| 9 | `…87bc4577` | text-dominant | #cbcda5 / #cbcda5 / #15191c / #7f9600 | #15191c / #15191c / #9d8676 / #836b51 | bg/sf: field reader on 60% residual, fit explained 25% of it, form flat; fg: **text** (letter, sign); accent: **subject** (plant, pole, table) |
| 10 | `…724bf265` | text-dominant | #0f0f0f / #0f0f0f / #aafd53 / #aafd53 | #0f0f0d / #0f0f0d / #0e2511 / #46c629 | bg/sf: field reader on 82% residual, fit explained 90% of it, form flat; fg: **text** (letter); accent: collapsed — no eligible subject colour |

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
