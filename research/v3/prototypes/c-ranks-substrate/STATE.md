# Arm C — ranks on an area substrate — STATE

**2026-08-29, milestone 1 — CLOSED: MECHANISM-FALSIFIED (day-2 kill).** Orchestrator note: this arm's fork could not spawn workers,
so the orchestrator implemented directly; every claim below is from runs it executed itself, with
the artifact named.

## Pre-registration — the day-2 substrate kill (written BEFORE the instrument ran)

**Claim under test.** The octave-ladder *extent* field E (`src/ladder.ts`) is an area integral whose
ordering drifts less under changes that should not matter than P3's binary edge → distance-transform
depth field. This is the design's reason to exist (proposal §8; `PROPOSAL_COMPARISON.md` §4 Arm C).

**Instrument.** P3's field-drift instrument, unchanged in its statistics
(`.worktrees/p3-fields/research/v3/prototypes/p3-fields/measurements/substrate/field-drift.ts`,
`SUBSTRATE_2_PREREG.md` Measurement A): on the same 539 files (200 rendition pairs, both sides; the
first 50 covers of `perturbation-set-1` × {dither-lsb1, jpeg-q92}), the field set's e₁-relevant
ordering summary — the (1 − τ) quantile (`e1Q95`) and the median (`e1Q50`) of OKLab distance from
the field set's cascade median — compared as **median |log ratio|** across each pair. P3's binary
column is **not recomputed**: its rows (`field-drift-summaries-s*.jsonl`, 539 files, shard-verified)
are joined by file path. My column: field set = the top 25 % of E over eligible pixels (the same
fraction P3's F takes of depth), τ = 0.05 as P3's `TRIM_LEVEL`.

**Bar, fixed now.** Extent passes iff BOTH:
1. cross-rendition `e1Q95` median |log ratio| ≤ **0.0542** (half of binary's 0.1084);
2. same-resolution perturbation `e1Q95` median |log ratio| ≤ **0.0058** (half of binary's 0.0117);
and `e1Q50` must not contradict (extent ≤ binary on both columns). "≥2× better" is read as these
two clauses. The like-for-like paired subset (both substrates non-degenerate on both sides) is
reported beside the headline and must agree in direction.

**Branches.** PASS → the substrate is the mechanism's foundation; proceed to figure roles and the
round. FAIL on either clause → `MECHANISM-FALSIFIED`, report upward, stop spending on this arm.
Ambiguous (one clause passes, the other fails) → report as FAIL; the prereg is conjunctive
(P3's own ruling on exactly this shape, `SUBSTRATE_2_RULING.md`).

**Also recorded, not gating:** the same statistics for Γ = E·w·g (the field set the pipeline
actually uses when the fit explains ≥ 0.5), and the extent-only field fraction (exactly 0.25 by
construction — a tautology, stated as one, as P3 stated its coherence fFraction).

## Result — **FAIL on both clauses. MECHANISM-FALSIFIED per the pre-registration.**

`measurements/field-drift.json`, `field-drift-report.txt`; 539/539 files, 0 errors, 200 pairs,
100 perturbations, 0 incomplete; binary column = P3's own rows, joined by path.

| statistic (e1Q95, median \|log ratio\|) | binary (P3) | **extent** | bar (half of binary) | clause |
|---|---|---|---|---|
| cross-rendition pairs (n = 160 / 167) | 0.1084 | **0.0620** | ≤ 0.0542 | **FAIL** (1.75× better, not 2×) |
| same-resolution perturbations (n = 88 / 92) | 0.0117 | **0.0075** | ≤ 0.0058 | **FAIL** (1.56× better, not 2×) |

Not contradicting (recorded, not gating): e1Q50 pairs 0.2323 → 0.1072, perturbations 0.0635 →
0.0257; paired common subset (n = 159 / 88): extent smaller on 91/159 pairs and 49/88
perturbations; resolution-differing pairs 0.1145 → 0.0691, same-resolution 0.0400 → 0.0074; per
arm: dither 0.0121 → 0.0089, q92 0.0115 → 0.0049. Γ = E·w·g: pairs 0.0615, perturbations 0.0062
(also above both bars). Extent's field fraction is 0.25 by construction (tautology, as stated).

**Reading, without reinterpretation.** The extent substrate drifts less than P3's binary substrate
in every column and on a majority of paired rows — the direction the design claimed — but by
1.6–1.75×, not the ≥ 2× the pre-registration required. The prereg is conjunctive and the bar was
fixed before the data; the honest outcome is FAIL. The arm stops here per its own branch rule.
What a successor would take: the direction is real (both arms, both e1 quantiles, the paired
subset), the resolution-indexed ladder narrows the cross-rendition gap most (0.1145 → 0.0691),
and the *same-resolution* cross-rendition drift falls 5× (0.0400 → 0.0074) — the substrate is
most stable exactly where the input differs only by encoding. A bar set at 1.5× would have passed;
that bar was not the one written down.

**Caveat on ρ\*.** Its gradient-side anchor (`…9021f65e`) and one flat-side anchor (`ddd8a0e7…`)
turned out to be covers 3 and 4 of the announced round-1 list; the measurement was made before the
list reached this arm, but the constant is not independent of the round. Stated here so no reader
counts it as clean.

## Measurements so far (0.1.0, commit 720fd17c + fixes)

- demo-20: 20/20 contract-valid in hard-mode `validatePalette` (I2 source support deferred, as P3).
  `measurements/demo-20-0.1.0.jsonl`.
- Cost (cold, single process, this machine): 300² 0.41 s · 700² 0.88 s · 1080² 1.87 s ·
  3039² **13.5 s** (ladder 5.7 s, field 2.8 s, figure 3.9 s — comparator sorts over 9 M pixels and
  seven 3-channel blur rungs). The proposal's "5–9 s" was optimistic, as the reviewer's standing
  note predicted; the honest lever is typed-array key sorts and a decimated coarse-octave path,
  both unbuilt.
- ρ* = 0.6, bracket (0.475, 0.804), n = 5 — `src/constants.ts`.

## Departures from the proposal, measured

1. `w = a_0` removed thin type from the ink field (title text lost to a light-grey logo on
   `ab67…9094`); ink is now `(1 − a_6)·‖c − B_6‖`. Antialias/ringing handled by the window cascade.
2. A window cascade wider than a small mark landed on the ground (`ab67…2a4a`); candidates are the
   cascade of the window's pixels distinct from the field ends (the contract bar as a membership
   test inside an order statistic).
3. No-field regime: below explained fraction 0.5 (P5's measured constant) Γ = E·w.
4. Bar softening (proposal §S2) not built; frozen regional bars everywhere.

## Open

- Figure election quality on dark covers at 1080/3039 px (near-black foregrounds published; contract
  floors near zero admit them) — a round question, not a tuning site.
- I2 source support deferred; `GRAFT_INVENTORY` negative result 5.
- Cost at 3000 px.
