# Retreat experiment 1 — result (2026-08-29)

Pre-registration: `../STATE.md` §"Pre-registration 2". Data: `retreat-test-1.jsonl` (one row per
cover on which the retreat fired: candidates, the geometric choice with its reach/thickness/area,
both backgrounds). Runner: `../retreat-test.ts`. Sets: face-probe, frame-probe, demo-20,
coverage-set-1 (250 covers, 2 duplicates). Bars were fixed before the run and not moved.

## Outcome: branch 1 on the letter of the pre-registration — with a finding that changes what the rule is

- **The retreat fired on 20 of 250 covers.** On every one of them the geometric rule changed the
  background (20/20 changed).
- **Beige-face cover `…46be9b20`:** RG publishes `#8d8cc8` (a lilac from the glowing ground behind
  the face) instead of the face beige `#fae8d0`; the thin blue frame (`#03befc`, thickness 0.019)
  was excluded by the thickness gate as designed. Success reading met. The published round-1
  palette on this cover is `#8d8cc8 / #8d8cc8 / #00bcfa / #7f7ca7` — the Capri blue the reviewer
  called "a very good pick" is the foreground.
- **Frame covers:** the retreat did not fire on any of the 8 frame probes (all had an accepted
  component), so the "no frame band published" clause holds vacuously. Not evidence.
- **The finding.** In 19 of 20 rows the chosen candidate has `reach ≈ 1, thickness 0.15–0.5,
  area 0.92–1.0`: it is the mark reader's *large unexplained region*, and on a no-field cover that
  region is essentially **the whole image minus the accepted claims**. The geometry did no
  discriminating work — every such region trivially touches the border. What actually changed the
  answer is the *colour read*: the region's representative (P5's max-mass exact triple inside the
  region's own bar-neighbourhood of its robust colour) instead of P5's highest-field-mass triple
  under the residual weights. On the beige cover that difference is face-beige → ground-lilac,
  because the face is a *claim attempt* (excluded from the region) whereas the field-mass triple
  counted it.

So the honest name for what ships is: **"on a no-field cover, the ground colour is the robust
colour of everything the fit rejected that is not a component attempt or a thin band"**, not "the
ground is chosen by border reach". The reach/thickness gates remain in the code and are inert on
this data except for the thin-band exclusion, which did fire (the blue frame).

## The 20 changed backgrounds (mass retreat → geometric retreat)

`#fae8d0→#8d8cc8` (beige face), `#292728→#9999a3`, `#000000→#b75c3d`, `#e7eaf1→#7c875c`,
`#000000→#100315`, `#220718→#29363f`, `#000000→#c49da0`, `#010100→#774159`, `#f9fbf8→#896d55`,
`#f9fbf8→#907c73`, `#000000→#5a5551`, `#000000→#272729`, `#f8d718→#5e6987`, `#fafafa→#6d5950`,
`#000004→#583a30`, `#010103→#344b51`, `#060409→#83605c`, `#fbfaf8→#5c6795`, `#272240→#5b485b`.

Pattern: the mass retreat published an extreme (pure black / near-white) on 13 of 20; the region
read publishes a mid-tone. Which is right on which cover is the reviewer's call; none of these 19
other covers is in round 1, so the round tests only the beige-face case directly.

## Open

- Whether the region colour read is right on the 19 non-probe covers (fresh-cover draws will hit
  some of them over time; no round item is spent on it now).
- The frame class remains unmeasured under the retreat (no frame cover retreats).
