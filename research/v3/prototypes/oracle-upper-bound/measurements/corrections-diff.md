# What the corrections moved — `oracle-upper-bound` 0.1.0 → 0.2.0

Baseline: `measurements/oracle-set.jsonl` at commit `091061dd` (version 0.1.0, the pre-correction
run). Current: the same file at 0.2.0. Same 30 covers, same masks, same Arm B machinery.

## The ground did not move

**Background and surface are byte-identical on all 30 covers**, and so is the field form
(flat 20 / two-block 6 / ramp 4). The reason is worth stating rather than claiming a win: the field
reader was **already** Arm B's, run on residual pixels, so correction 1 changed what the arm
*claims* and what its diagnostics *report*, not what the fit computed. Correction 2 (`frame`)
removed a group that had never fired on any of the 142 masked covers.

What correction 1 did change is honesty of the internals: `figureFraction` and `canvasFraction` are
no longer asserted from mask membership but written by the fit, and `isFigure` is Arm B's
`figureFraction > 0.5` again. That is what makes the mean **50.7% explained fraction** on the
residual a readable number instead of an assumption.

## The figure seats moved on 3 covers — all of them correction 3

| cover | class | 0.1.0 (bg / sf / fg / ac) | 0.2.0 (bg / sf / fg / ac) | why |
|---|---|---|---|---|
| `…e02567b1.jpg` | flat-graphic | #ffffff / #ffffff / #eb3953 / #eb3953 | #ffffff / #ffffff / #e9304f / #e9304f | — |
| `…8ed14132.jpg` | photo-subject | #fcfcfc / #fcfcfc / #831106 / #831106 | #fcfcfc / #fcfcfc / #f3f3f3 / #f3f3f3 | — |
| `…c4d81e13.jpg` | text-dominant | #d0baa2 / #eaddcc / #aba575 / #fafafa | #d0baa2 / #eaddcc / #aba575 / #aba575 | — |

## Counters the corrections added

| | 0.1.0 | 0.2.0 |
|---|---|---|
| foreground from a `badge` colour | 2 | **0** |
| foreground from a `text` mask | 20 | 21 |
| foreground by fallback to Arm B's rule | 8 | 9 (7 no-text-pigment, 2 text-infeasible) |
| covers with zero text masks above the run's cut | not counted | **5 of 30** |
| accent collapsed | 9 | 10 |
| mean fit-explained fraction of the residual | not reported | **0.507** |
| contract violations, hard mode with source support | 0/30 | **0/30** |
