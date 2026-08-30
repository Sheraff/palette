# Upper-bound experiment — pairwise round `pair-031` (10 items)

**Staged, not pushed.** Payload: `items.json`, in the review server's push schema
(`research/v3/src/review-server/README.md`, "Pushing a batch"). `itemId` is the artwork stem;
`variantId` appears only in the payload and is hidden by the server's per-batch salt.

**Kind:** pairwise, `purpose: "mechanism"` — the round tests a mechanism (object perception as the
source of role assignment), not a candidate for integration.

## Sides

| side | what it is |
|---|---|
| `oracle-upper-bound-0.1.0` | this arm, at `1927b988` (dirty: the arm's own files are uncommitted at run time; the commit that follows carries them). Given the dev-time oracle's SAM masks and VLM labels; **dev-time only, ships nothing**. |
| `b-tree-first-0.2.0` | Arm B's own default, unmodified, run in its own worktree at `8bd84622` (dirty: `data/honesty/*` and `measurements/surface-census.jsonl` only — no file under `prototypes/b-tree-first/src/` is modified). |

Both sides use the same contract machinery — feasibility, the relaxation ladder, exact-pixel
publication and hard-mode validation are Arm B's code, copied into this arm with `PROVENANCE:`
headers. A difference between the two palettes on one cover is therefore a difference in
**evidence**, not in machinery.

## The pre-registered question

> **With perfect object information, do role assignments become right?**

**The brief's bar cannot be evaluated as written.** It reads: *oracle side preferred on ≥ 2/3 of
items where Arm B was weak/unacceptable in rounds 1–2.* Measured 2026-08-30: **0 of the 13
round-1/round-2 covers carry SAM masks**, and only 1 of the 35 Phase-2 covers the reviewer has
commented on does. No cover the reviewer has already judged can be in this set except that one
(`…76a6b67d`, in `pair-033`). The covers that carry the *face-as-field* and *label-logo* complaints
have no masks at all; they are listed as "needs masks" in `../../STATE.md`.

**The bar this round therefore runs on**, pre-registered here before release, on the class-analogue
question:

- **Primary:** the oracle side is preferred on **≥ 2/3 of the items across the three batches**
  (≥ 20 of 29). Below that, perfect object information does **not** buy right role assignment, and
  the complaint class is not about object perception.
- **Secondary, and the one that carries the diagnosis:** on the **19 items where the oracle seats a
  `text`-mask colour as the foreground**, the oracle is preferred on ≥ 2/3. If the primary bar
  fails but this one passes, the finding is narrower and sharper: object perception fixes the
  *foreground*, and the field and accent complaints have another cause.
- **Falsifier:** if the oracle side is preferred on **< 1/2** of items, the hypothesis is refused for
  this corpus and the plain-code arms should stop reaching for object perception.

Grades are the round's primary signal, per the standing convention; the preference is what the bars
above are counted on.

## Items

| # | cover | class | oracle (bg / sf / fg / ac) | Arm B (bg / sf / fg / ac) | why the oracle differs |
|---|---|---|---|---|---|
| 1 | `…e02567b1` | flat-graphic | #ffffff / #ffffff / #eb3953 / #eb3953 | #ffffff / #ffffff / #e61e43 / #000000 | fg: badge; accent: — |
| 2 | `…b88692d9` | flat-graphic | #e0e1db / #e0e1db / #ccc8af / #ccc8af | #ddded8 / #ddded8 / #0e0d0b / #030000 | fg: text; accent: — |
| 3 | `…c95a2222` | flat-graphic | #ffffff / #ffffff / #a3a3a3 / #c5ba9c | #ffffff / #ffffff / #979797 / #1b1a18 | fg: text; accent: subject |
| 4 | `…0ffcbe42` | mixed | #c9c9c7 / #777870 / #626256 / #626256 | #c9c9c7 / #777870 / #555249 / #3b3b33 | fg: ground; accent: — |
| 5 | `…4c0e525b` | mixed | #557574 / #557574 / #f8f7f3 / #fbf1ac | #537372 / #537372 / #050505 / #000000 | fg: text; accent: subject |
| 6 | `…326b2ca2` | photo-subject | #111727 / #111727 / #84c0d8 / #65a4c7 | #7cb9d6 / #121828 / #93c3d9 / #cee9f0 | fg: ground; accent: subject |
| 7 | `…5337f66a` | photo-subject | #1b387c / #1b387c / #a1e5fc / #be9990 | #153777 / #153777 / #02000f / #0c1631 | fg: text; accent: subject |
| 8 | `…efc360ad` | photo-subject | #000000 / #010101 / #cd1227 / #f22632 | #000000 / #010101 / #696768 / #420e00 | fg: subject; accent: subject |
| 9 | `…87bc4577` | text-dominant | #cbcda5 / #cbcda5 / #15191c / #7f9600 | #15191c / #15191c / #9d8676 / #836b51 | fg: text; accent: subject |
| 10 | `…724bf265` | text-dominant | #0f0f0f / #0f0f0f / #aafd53 / #aafd53 | #0f0f0d / #0f0f0d / #0e2511 / #46c629 | fg: text; accent: — |

`fg:`/`accent:` name the **mask group the oracle read the seat from** — `text`, `subject`,
`badge` (a label logo / watermark / parental-advisory mark), `ground`, or `—` when the accent
collapsed. Two facts to read alongside the table:

- The oracle **collapses the accent on 9 of 29 covers**; Arm B collapses it on **none**. The oracle
  collapses exactly when no `subject`-mask colour is both distinct and contract-feasible, which is
  the brief's rule; whether the reviewer wants a fourth colour there anyway is one of the things
  this round asks.
- The oracle's foreground is a `badge` colour on 2 covers (`…e02567b1`, `…8ed14132`). That is a
  **known defect of the rule as briefed**: badge colours are barred from the accent seat and not
  from the foreground, so the fallback can land on one. Recorded before release, not after.

## What is not in this round

- No `frame` cover. `frame` survives the SAM run's calibrated cut on **zero** of the 142 masked
  covers, so the frame-steals-the-ground class is untested here.
- `images/artofficial.jpg` (1000x1000) is dropped: **Arm B's HEAD default runs out of heap on it**,
  so no paired item exists. That is a finding about Arm B's cost, recorded in `../../STATE.md`.

## Staging facts

- Oracle side: `measurements/oracle-set.jsonl`, 30/30 covers, **0 contract violations** in hard mode
  with source support, 19.2 s total in one process.
- Arm B side: `measurements/arm-b-set.jsonl`, 29/30 covers (1 OOM), 0 violations on the 29.
- Nothing was tuned on these covers: no constant was set or moved after running them.
