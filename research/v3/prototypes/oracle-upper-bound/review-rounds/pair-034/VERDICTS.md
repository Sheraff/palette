# `pair-034` — released verdicts, decoded

**Batch** `pair-034`, released `bc-mtfksy0c-ec7e5844`, 10/10 judged, batch-complete note: (empty).

## 0. Record census, and one thing that is not here

| record type carrying this batch id | count |
|---|---|
| `verdict` | 48 (autosave drafts over **10** distinct items; latest per item wins) |
| `amendment` | 0 |
| `note` | 0 |
| `veto` | 0 |
| `endorsed-sample` | **0** |

**There is no `endorsed-sample` record for this batch.** The warehouse holds exactly two
`endorsed-sample` records in total and both belong to Phase 2 batches (`phase2-pair-019`,
`phase2-pair-023`). The composed palette that exists for this round is **inside a verdict comment**,
quoted verbatim in §3 below; a second comment refers to a composition made in the "compose a
palette" UI that was **not persisted as a record**, so its hexes are not recoverable here. Anyone
wanting that palette must ask the reviewer or re-open the UI.

**Two of ten items carry a comment.** The other eight carry `comment: ""`, so §4 reports them as
having no reviewer text rather than guessing at one.

## 1. Decode, and how it was verified

The warehouse writes a pairwise verdict in **served** order: `sideA` is what the reviewer saw as A,
and it carries that side's true `variantId`. The de-blinding was still checked rather than trusted,
against `data/review-server/batches.jsonl` (salt `4975cbdb4a9510a4…`) joined with this arm's
own `review-rounds/pair-034/items.json`:

> for every item and both letters, `warehouse.side<letter>.palette` and `.variantId` must equal
> `items.json.sides[blinding[letter]]`.

**20 of 20 side-comparisons matched; 0 mismatches.** `tools/decode-pair-034.ts` fails loudly and
writes nothing if any comparison fails. The oracle was served as side A on 6 items and side B on 4.

## 2. Per cover

| cover | oracle (bg / sf / fg / ac) | Arm B (bg / sf / fg / ac) | oracle served as | oracle grade | Arm B grade | preference | confound | note |
|---|---|---|---|---|---|---|---|---|
| `…46be9b20` | #00bdfd / #00bdfd / #06cafc / #fde9d0 | #00bdfd / #00bdfd / #000000 / #000400 | side A | **unacceptable** | **unacceptable** | **arm-b** (explicit) | no | yes |
| `…90bed1b2` | #009534 / #009534 / #fefefe / #cca4af | #01913a / #01913a / #71ceb3 / #080000 | side B | **acceptable** | **weak** | **oracle** (prefilled) | no | — |
| `…369bb7b9` | #000000 / #000000 / #202731 / #161614 | #000000 / #000000 / #4c5051 / #e2dbc9 | side B | **unacceptable** | **weak** | **arm-b** (prefilled) | no | — |
| `…ebdb3152` | #fefdfb / #fefdfb / #8a817c / #ddcac3 | #fdfcfa / #fdfcfa / #000000 / #141414 | side A | **weak** | **acceptable** | **arm-b** (prefilled) | no | — |
| `…e0d9b8c5` | #fefcd6 / #f5bad6 / #6ac7bc / #6ac7bc | #fefcd6 / #f5bad6 / #010200 / #000000 | side A | **weak** | **weak** | **arm-b** (explicit) | no | — |
| `…9021f65e` | #fce4e2 / #eccccd / #fff1ee / #dbc5ae | #fce4e2 / #eecccd / #757279 / #221c1c | side B | **unacceptable** | **weak** | **arm-b** (prefilled) | no | — |
| `…ce89fe0c` | #ccc6c6 / #ccc6c6 / #9a8e90 / #7d6d70 | #d3cdcf / #d3cdcf / #381f25 / #4b343a | side A | **acceptable** | **acceptable** | **oracle** (explicit) | no | — |
| `…04efb995` | #060606 / #060606 / #818181 / #c7c7c7 | #050505 / #050505 / #3f3f3f / #626262 | side B | **acceptable** | **weak** | **oracle** (prefilled) | no | — |
| `…17e8f81f` | #121212 / #121212 / #9775bf / #9775bf | #131112 / #161417 / #fffeff / #2a302c | side A | **weak** | **unacceptable** | **oracle** (prefilled) | no | yes |
| `…87b17bb1` | #373c36 / #373c36 / #e6dcd0 / #ab9caf | #373c35 / #373c35 / #7e887d / #434a43 | side A | **weak** | **unacceptable** | **oracle** (prefilled) | no | — |

Tally: oracle **5**, Arm B **5**, no-preference **0**. No confound flags, no vetoes, no retractions.
Seven of the ten preferences are `prefilled` (the grades already implied them); **three** are
`explicit` — `…46be9b20`, `…e0d9b8c5` and `…ce89fe0c`, the last two being the round's only
equal-grade pairs, where the page prefills nothing and a preference has to be pressed.

## 3. Reviewer text, verbatim

### `…46be9b20` — oracle served as side **A**, Arm B as side B

Verdict `v-mtfk1ji4-db1e040d`, grades: oracle **unacceptable**, Arm B **unacceptable**, preference **arm-b** (explicit), confound False. 25 autosave drafts; the last one is the record.

> A is unreadable
> both use light blue as the background, which it is not (light blue is the main typography, and the frame around the artwork)
>
> from the 24 extracted swatches, we could do something like:
> background Snow — #ffffff
> surface Matt Purple — #9b6bfd
> foreground Capri — #01bdfd
> accent Pink Frosting — #f38dd6
>
> though the pink accent is just a fallback because some of the artwork's colors are missing in the swatches (yellow, red, neon pink, orange)

### `…17e8f81f` — oracle served as side **A**, Arm B as side B

Verdict `v-mtfkp6n2-5bf5040b`, grades: oracle **weak**, Arm B **unacceptable**, preference **oracle** (prefilled), confound False. 14 autosave drafts; the last one is the record.

> Side A is almost good, but having only 2 colors for an artwork that depicts a very rich sunset is really missing too much of the artwork's identity. At least the accent should use some of the rich pink or orange
>
> in the "compose a palette" i'm also proposing a full reversal, where we use the full sunset colors as a 3-point background gradient, and then black and white as the foreground/accent

**The composed palette in the first note, verbatim, with the names the server served:**

```
background  Snow           #ffffff
surface     Matt Purple    #9b6bfd
foreground  Capri          #01bdfd
accent      Pink Frosting  #f38dd6
```

It was composed **from neither side** — it is built from the round's own 24 extracted swatches, and
the note says the pink accent is *"just a fallback because some of the artwork's colors are missing
in the swatches (yellow, red, neon pink, orange)"*. `#01bdfd` "Capri" is one step from the oracle's
published background `#00bdfd`; the reviewer puts that colour on the **foreground**, which is where
the Phase 2 note on this same cover put it too (*"Capri blue foreground is a very good pick"*).

## 4. What the notes say went wrong, per cover — facts about the cover, not rules

- **`…46be9b20`** — oracle: The note says the oracle side (A) is **unreadable** — it published `#00bdfd` as background and `#06cafc` as foreground, two blues one step apart. Arm B: The note says Arm B (B) made the same field mistake: it also used the light blue as background. The note states what that blue *is* on this cover — **the main typography and the frame around the artwork** — so both sides published a frame colour as the ground.
- **`…90bed1b2`** — **no note.** Grades only (oracle acceptable, Arm B weak, preferred oracle). Nothing on the record says what went wrong on either side, and nothing is inferred here.
- **`…369bb7b9`** — **no note.** Grades only (oracle unacceptable, Arm B weak, preferred arm-b). Nothing on the record says what went wrong on either side, and nothing is inferred here.
- **`…ebdb3152`** — **no note.** Grades only (oracle weak, Arm B acceptable, preferred arm-b). Nothing on the record says what went wrong on either side, and nothing is inferred here.
- **`…e0d9b8c5`** — **no note.** Grades only (oracle weak, Arm B weak, preferred arm-b). Nothing on the record says what went wrong on either side, and nothing is inferred here.
- **`…9021f65e`** — **no note.** Grades only (oracle unacceptable, Arm B weak, preferred arm-b). Nothing on the record says what went wrong on either side, and nothing is inferred here.
- **`…ce89fe0c`** — **no note.** Grades only (oracle acceptable, Arm B acceptable, preferred oracle). Nothing on the record says what went wrong on either side, and nothing is inferred here.
- **`…04efb995`** — **no note.** Grades only (oracle acceptable, Arm B weak, preferred oracle). Nothing on the record says what went wrong on either side, and nothing is inferred here.
- **`…17e8f81f`** — oracle: The note says the oracle side (A) is **almost good** but publishes only 2 colours for an artwork depicting a rich sunset, so it misses too much of the identity; the accent should have taken some of the rich pink or orange. (The oracle collapsed the accent onto the foreground here: `#9775bf` in both seats.) Arm B: The note says nothing about Arm B on this cover beyond the grade **unacceptable**.
- **`…87b17bb1`** — **no note.** Grades only (oracle weak, Arm B unacceptable, preferred oracle). Nothing on the record says what went wrong on either side, and nothing is inferred here.

## 5. The four pre-registered bars, scored exactly as written

The bars are quoted from `../pair-031/ROUND.md`, which `pair-034/ROUND.md` incorporates by
reference, plus `pair-034`'s own statement of the brief's original bar.

| # | bar as written | measured | verdict |
|---|---|---|---|
| Original (pair-034's own) | *"the oracle side preferred on ≥ 2/3 of the items where Arm B was weak or unacceptable in rounds 1–2"* — every item in this batch is such a cover | **5 / 10 = 0.500** | **FAIL** |
| Primary | *"the oracle side is preferred on ≥ 2/3 of items across the three batches (≥ 20 of 29)"* | **not evaluable** — `pair-031`..`pair-033` are staged, not released. On this batch alone: 5/10 | **not scorable yet** |
| Secondary | *"on the items where the oracle seats a `text`-mask colour as the foreground, the oracle is preferred on ≥ 2/3"* | **2 / 5 = 0.400** (`…46be9b20`, `…90bed1b2`, `…e0d9b8c5`, `…9021f65e`, `…04efb995`) | **FAIL** |
| Field | *"on items where the two sides disagree about the background, the oracle side is preferred on ≥ 2/3"* | **5 / 6 = 0.833** | **PASS** |
| Falsifier | *"oracle preferred on < 1/2 of items ⇒ the hypothesis is refused for this corpus"* | 5/10 = 0.500, which is **not** < 0.500 | **does NOT fire** |

### Which branch fires

`pair-031/ROUND.md` pre-registered one branch by name: *"If the primary bar fails and this one
[the secondary, foreground] passes, object perception fixes the **foreground** and the field
complaints have another cause."* **That branch does not fire.** What fires is its mirror image,
which the round did not name in advance and therefore must be reported as an unregistered outcome
rather than a confirmed hypothesis:

- the **field** bar passes (5/6) — where the two sides disagree about the background, the reviewer
  goes with the side that read its field on the figure-subtracted residual;
- the **foreground** bar fails (2/5) — on the covers where a text mask decided the foreground, the
  reviewer preferred Arm B three times out of five;
- the **original** bar fails and the **falsifier** does not fire, so the round is neither a pass nor
  a refusal: it lands exactly on the boundary, 5–5.

One caution against over-reading the field bar: 6 items is a small denominator, and 8 of the 10
preferences were prefilled from the grades rather than pressed, so on seven of ten items "preference" is a
restatement of the grade pair rather than an independently pressed judgement.
