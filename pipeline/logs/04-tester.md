# Stage 4: Tester / Experimenter log

**Agent:** Claude (Opus 5.5) in Claude Code, role prompt `pipeline/prompts/04-tester.md`.
**Read first:** SPEC, ARCHITECTURE (§10, §13), pipeline README, logs 01, 02a, 02b, 02c and 03.
**Edited or created:**
- `tests/verification.test.js` (new)
- `scripts/plot-results.mjs` (new)
- `scripts/run-diagnostics.mjs` (new)
- `results/*`
- `docs/RESULTS.md` (new)

**Not touched:** `src/sim/` (no bug found that needed a change), `index.html`, `css/`, `src/ui/`.

## Tests
- At the start, `node --test tests/` gave **35/35 pass**.
- Most ARCHITECTURE §13 / SPEC checks were already covered: clean doc = Clear, planted R1/R2+R3/R4/R5 errors, trace 0 gives no vision evidence beyond clean noise, misread-guard labelling, total agent failure, same-seed `summary()`.
- I added `tests/verification.test.js` (7 tests) for the gaps:

| test | what it checks |
|---|---|
| reproducibility (experiment) | `runExperiment('E1')` run twice gives deep-equal rows; another seed gives different rows |
| reproducibility (CSV) | the per-document `exportCsv()` is byte-identical for the same seed |
| single clean doc | with `nDocuments = 1` and default noise, the document is Clear (ARCH §13 wording) |
| one failed OCR agent | the total's line is unread, R2 and R3 report `skipped`, the pipeline reaches phase 5, and the score is finite with a valid tier |
| one failed vision agent | no `vision-ela` evidence, while the other 4 checks still fire on a strong trace |
| random failures 0.3 | 150-document benchmark with no crash; every system score is finite and in [0, 1] |
| misread guard at document level | on clean receipts with 20 % OCR errors, the mean Inkspection score is lower with the guard (0.3) than without it (1.0); rules-only is identical in both runs |

After the additions: **42/42 pass** (≈ 5 s; the experiment-reproducibility test takes ≈ 2.4 s).

## Bugs
**I found no bug in `src/sim`.** Several results looked suspicious at first. I checked the mechanism of each:
- **Vision-only near chance in most experiments.** This is not a bug. With a per-word artifact rate of 0.1, 91 % of clean receipts have an artifact. The noisy-OR then gives a median vision-only score of 1.0 for clean and forged receipts alike. At artifactRate 0, vision-only PR-AUC is 0.76. This is a property of the default parameters, and RESULTS.md reports it as a threat to validity.
- **Rules-only F1 is constant at 0.459.** Its threshold is calibrated to 0 in every run (about 20 % of forgeries break no rule), so it flags everything. That gives exactly the base-rate F1. Its PR-AUC does move as expected.
- **E2: Inkspection F1 and workload are identical at rates 0.4, 0.5 and 0.6.** This comes from common random numbers. The documents that switch type are caught either way, and the threshold is set by vendor and date edits, which this sweep does not touch. PR-AUC differs between the three points.
- **E3/E6: Classic ELA and Vision-only lines are exactly flat.** This is correct by design: they do not read OCR output, Classic ELA ignores agent failures, and the RNG streams are separate.

No parameters or formulas were changed.

## Runtime
- `node scripts/run-experiments.mjs E1 E2 E3 E4 E5 E6 --reps 10 --docs 200`: **90 s** in total, at the full reps and docs the prompt asked for (each sweep 16–17 s; E5 7 s).
- `node scripts/run-diagnostics.mjs`: about 3 min. It runs:
  - E3 with the guard off;
  - recall targets 0.8, 0.9 and 0.95;
  - score distributions;
  - E4 with corroboration off, in two variants.
- `node scripts/plot-results.mjs` writes `results/figures/E1–E6.svg`, plus `E3-noguard.svg` on request.
  - Each figure has 3 panels: F1, PR-AUC and workload, with 95 % CI bands (whiskers for E5).
  - The colours, dashes and markers are copied from `src/ui/theme.js`.

## Experiment verdicts (Inkspection unless stated; mean ± 95 % CI half-width)
| exp | verdict | key numbers |
|---|---|---|
| E1 pixel trace | **confirmed** (caveat) | Vision-only PR-AUC 0.303 at strength 0, which is chance. Inkspection PR-AUC 0.718 ± 0.026 → 0.923 ± 0.013, F1 0.496 → 0.684. At strength 0 its F1 is only just above the 0.46 floor, with workload 0.83 |
| E2 consistent forger | **confirmed** | Rules-only PR-AUC 0.406 → 0.308 (chance). Inkspection flat: PR-AUC 0.905 → 0.897, F1 0.609 → 0.605 |
| E3 OCR noise | **confirmed** | Rules-only PR-AUC 0.663 → 0.305. Inkspection 0.914 → 0.868. With the guard off, Inkspection falls to 0.620, so the guard does the work |
| E4 artifacts | **confirmed** | Classic ELA PR-AUC 0.695 → 0.308 and workload 0.82 → 0.96. Inkspection 0.936 → 0.827. With corroboration off the loss is 0.181 instead of 0.109 |
| E5 ablation | **confirmed** | PR-AUC: full 0.898, no-pix 0.801, no-typo 0.774, no-sem 0.786, no-corroboration 0.846. F1: full 0.606, the modality ablations 0.51–0.53 |
| E6 agent failure | **partly confirmed** | No crashes, and the decline is smooth: PR-AUC 0.898 → 0.722. But Inkspection loses the most, and its F1 lead at 95 % recall (0.497 vs 0.486) falls inside the CIs from about 0.15 upward. The baselines are flat only because they are near chance or ignore agents |

**Research question.** Corroboration wins when edits leave traces in two or more modalities on the same word while false signals are single-modal (artifacts, misreads). It gives no help on edits that only one modality can see: vendor edits, and date edits that are valid and leave no typography trace. Those edits drive the 95 %-recall workload to 65 %; it drops to 27 % at an 80 % recall target.

## For the team / UI (reported, not changed)
- The Reviewer's UI findings #5–#9 (`src/ui/main.js` keyboard shortcuts during a benchmark, live parameter writes, unvalidated reps/docs inputs) are outside my scope. I did not re-check them in a browser.
- **Suggestion:** when the app shows F1 at a 95 % recall target, also show PR-AUC, or a recall-target selector in the plots. F1 at that operating point hides most of the differences between the baselines.
