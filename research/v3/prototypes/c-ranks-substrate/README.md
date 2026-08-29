# Arm C — ranks on an area substrate

**Design:** `research/v3/phase-3/proposals/ranks-new-substrate.md`, corrected by
`research/v3/phase-3/PROPOSAL_COMPARISON.md` §4 (Arm C) and both reviews. Current state and
measurements: `STATE.md`. Every constant: `src/constants.ts`, each with a provenance tag.

## Mechanism, in one paragraph

Decode at native resolution (no resampling; alpha < 255 excluded, never matted). Build an
**octave ladder** of blurred surrounds in linear light at σ_j = longEdge·2^j/512, j = 0…6, and per
pixel measure agreement with each surround in units of the contract's frozen regional same-colour
bar; the sum over octaves is **extent** E — a continuous, threshold-free, resolution-indexed
replacement for P3's binary edge → distance transform. A Tukey-IRLS affine colour fit weighted by
E·w gives what the field explains (g) and the fit's spatial colour-gradient direction t. The
**ground band** is the top quartile of Γ = E·w·g (or E·w when the fit explains < 0.5 — the
no-field regime, flagged). Background and surface are the **cascade pixels** (iterated lower
medians, exact artwork pixels) of the band's low-t and high-t windows; which is the background is
the end with the larger Γ mass; they collapse when within their pair's bar. The **gradient
boolean** is whether the OKLab segment between them is supported by band mass all the way along
(min/median support ratio > ρ*), decided before any figure colour and identically on both
branches. Foreground and accent come from the **ink ordering** `(1 − a_6)·‖c − B_6‖`, walked
window by window, each window's candidate being the cascade pixel of its pixels distinct from the
field ends: the foreground is the most ink-like candidate that clears `minTextContrast` as a
minimum over the **whole interpolated ramp**; the accent is the feasible candidate (contract's
conjunctive accent clause, distinct from ends and foreground) with the largest separation in
ruler units, ties within one ruler unit going to the higher ink rank; none → collapse. Relaxation
when no foreground is feasible: flat → surface collapsed → the declared white/black escape.

## The discipline lines

- **Publication line (P3, kept):** every published colour is an exact artwork pixel, the cascade
  pixel of a band of a per-pixel scalar ordering. No colour is ever synthesised into the output.
- **Lipschitz line (replaces P3's "nothing colour-bearing is ever created"):** every intermediate
  field is an integral or order statistic over an area, free of any binary, with a written bound
  on its movement per unit of colour perturbation, and no field is produced by propagating a
  thresholded decision. Created colours (blurred surrounds, the A→B segment samples) are permitted
  *inside a field's computation* as measurement points and nowhere else. The one boolean-producing
  comparison against the bar in the selection path — restricting a window to pixels distinct from
  the field ends before taking its median — is inside an order statistic and is named in
  `src/figure.ts`.

## What this arm says plainly

- The ground band's top-quartile cut is an **eligibility gate on the two field seats**; every
  pixel reaches the figure seats (the ink ordering is walked to its end), not the field seats.
- Source support (contract invariant 2) is **deferred** at validation, as P3 did: exactness is
  structural, and the raw-share floor is a measured wall.
- ρ* is the one judged threshold, anchored on n = 5 (`constants.ts`); the accent's functional
  distance remains the contract's `[UNCALIBRATED]` placeholder.
- The frozen regional bars are used unchanged in every contract test; the proposal's softened
  ruler is not built.

## Layout

`src/` — the pipeline (`candidate.ts` is the devloop adapter). `measurements/` — the day-2 kill
(`field-drift.ts`, P3's instrument re-run on extent) and run artifacts. `tools/` — `smoke.ts`,
`run-set.ts` (diagnostic runner), `rho-probe.ts`.

Provenance of ported code: `decode.ts`, `primitives.ts` from P3 (`.worktrees/p3-fields`, commit
7c4b5d96); `blur.ts` from P6 (`.worktrees/p6-figureground`, commit dd9099ba); the fit follows P5's
description (`.worktrees/p5-fieldfit`, commit e7c0f508) without copying code.
