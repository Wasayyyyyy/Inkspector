# Stage 3: Reviewer log

**Agent:** Claude (Opus 5.5) in Claude Code, role prompt `pipeline/prompts/03-reviewer.md` (including the
binding Orchestrator rulings). **Edited:** `src/sim/agents/adjudicator.js`, `src/sim/agents/ocr.js`,
`src/sim/stats.js`, `scripts/serve.mjs`, `tests/pipeline.test.js`, `tests/metrics.test.js`, `docs/SPEC.md` (§6);
new `scripts/check-imports.mjs`. **Not touched:** `index.html`, `css/`, `src/ui/` (UI issues are reported below
with file:line as of the time of review; the concurrent design pass may shift line numbers).

## Findings

| # | file:line | severity | finding | action taken |
|---|---|---|---|---|
| 1 | `src/sim/agents/adjudicator.js` `fuseWord` | bug (ruling 1) | A word whose only evidence is below `signalThreshold` (nSig = 0) still got p = σ(raw − bias) ≈ 0.08–0.10. A misread-guarded R1 failure attaches to ~8 words, so noisy-OR added ≈ 0.5 to a clean doc: the misread guard barely worked at document level. | `p = 0` when nSig = 0 (covers the old "no evidence" case too). SPEC §6 updated. Tests added. |
| 2 | `src/sim/agents/ocr.js` `typographyZ` | bug (ruling 3) | ≈ 17.6 % of clean value words got typography evidence (nominal for max-of-4 \|z\| > 2.5: 4.9 %). See the mechanism below. Not a floor problem (the floor was 1e-6). | Reference is now every *other* word in the doc (leave-one-out, n ≈ 22). Its t-statistic, which is exactly Student-t(n − 1) under clean noise, is converted to the normal-equivalent \|z\|. Clean FP is now **4.3–4.5 %**. The threshold is unchanged. Helpers `studentTwoSidedP` and `normalTwoSidedZ` are in `stats.js`. SPEC §6 updated, tests added. |
| 3 | `src/sim/agents/adjudicator.js` `fuseWord` | spec deviation (fixed) | E5 ablation sets e.g. `wSem = 0`, but nSig still counted the semantic modality. A "no-sem" run therefore still collected the corroboration bonus from rule failures, so the ablation did not switch the modality off. | A modality counts towards nSig only if its weight is > 0. This is recorded in SPEC §6 and tested. |
| 4 | `scripts/serve.mjs:27` | bug (minor) | A malformed percent-encoding (`/%E0%A4%A`) made `decodeURIComponent` throw, and the server returned 500 with the error text. | Wrapped in try/catch, so the server now returns 403 (same path as a traversal attempt). |
| 5 | `src/ui/main.js:626` (`bindKeys`, key `S`) | bug (UI) | The `S` shortcut calls `setup()` without checking `this.busy`. During a benchmark the toolbar buttons are disabled, but pressing S replaces `this.model`. The benchmark loop then continues through `this.runOneDocument()` on the new, **uncalibrated** model, and the reported results mix both models. | Reported only (UI file). Fix: `if (this.busy) return;` in the S and `.` branches. Better still, let `runBenchmark` drive its local `m` instead of `this.model` (main.js:313). |
| 6 | `src/ui/main.js:625` (key `.`) | bug (UI) | The `.` shortcut calls `tick()` during a benchmark. Between chunks this steps the benchmark model by hand. | Reported only. Same guard as #5. |
| 7 | `src/ui/main.js:154-158` (`onParam`) | bug (UI, minor) | The parameter sliders stay enabled during a benchmark, and `onParam` writes straight into `model.params`. Moving a slider mid-benchmark changes the parameters for the remaining documents, after calibration ran with the old values. Outside a benchmark the same live write means changing `targetRecall`, `validationDocs` or `seed` has no effect until Setup or a benchmark, and the UI does not say so. | Reported only. Fix: disable the param panel in `setBusyUi`, or buffer changes until the benchmark ends. A "applies on Setup" hint would cover the second part. |
| 8 | `src/ui/main.js:373` (`demo`) | nit (UI) | Demo narration says "the forger edited one amount" (taken from `tampered`) even when "Show ground truth" is off. This is acceptable for a scripted demo, but it is ground truth on screen. | Reported only. |
| 9 | `src/ui/experiments-tab.js:94-95` | nit (UI) | `Number(reps.value)` / `Number(docs.value)` are not validated. An empty or 0 value runs 0 reps, and the plots show all-zero rows. | Reported only. Clamp to ≥ 1. |
| 10 | SPEC §0 vs `src/ui/main.js:39` | spec deviation (justified) | The UI imports `baselines.js` (`SYSTEMS`), which is outside the four modules SPEC §0 allows. The import is optional, with a fallback. `WORLD` is mirrored in `receipt-view.js:8`. | No change. Both are harmless. |
| 11 | `src/sim/document.js:165` | spec deviation (justified) | The 50/20/15 % edit-type weights are renormalised over 85. | No change. The weights in the SPEC do not sum to 1. |
| 12 | `src/sim/agents/ocr.js` `read` | spec deviation (justified) | Misreads hit amount words only. Date and vendor are read as "non-numeric" and are always correct. | No change. This is logged by the Core Coder. |
| 13 | `src/sim/agents/vision.js` `referenceStats` | nit | The "line has ≥ 3 words" branch is dead code, because receipt lines have ≤ 2 words. The doc-wide reference (n ≈ 23, MAD floor 0.5) is always used. The vision FP rate is ≈ 4 %/word over 3 one-sided checks, which is close to nominal. | No change. |
| 14 | `src/sim/model.js` `calibrate` | checked, OK | Calibration uses `rng.fork('validation')` and its own agents. It never touches the test stream or the history. | None. |

Further checks with no finding:
- **Label leakage:** `src/sim/agents/*` and `baselines.js` never read `tampered`, `forgeryType`, `trueValue`, `artifact` or `forged`. R5 reads `format`, which is visible on the printed receipt.
- **RNG:** there is no `Math.random` in `src/`.
- **NaN:** all scale estimates are floored, and typography returns z = 0 when fewer than 3 reference words exist.
- **Line sweep:** a vision agent visits lines `0..lines−1`, one per tick, as tested.
- **Evidence ids:** every evidence item is attached to a word id from the current doc.
- **Metrics:** `thresholdForRecall`, `prAuc` and `rocAuc` handle ties correctly.
- **Phase state machine:** matches SPEC §9.

## Ruling 2: why review workload is 60–100 % for every system

The UI is **not** using different thresholds. `live-plots.js` `flaggedAt` uses `score ≥ model.thresholds[s]`, the same rule as `summary()`, and the benchmark calibrates before it runs. The high workload is a real effect of calibrating to 95 % recall. Numbers are for default params, seeds 42–51, 200 test documents each, after fixes 1–3:

| system | F1 | PR-AUC | workload | recall | precision | word F1 | calibrated threshold (mean) |
|---|---|---|---|---|---|---|---|
| classic-ela | 0.461 | 0.343 | 0.946 | 0.961 | 0.303 | 0.185 | 0.359 |
| vision-only | 0.481 | 0.327 | 0.870 | 0.944 | 0.324 | 0.253 | 0.844 |
| rules-only | 0.459 | 0.368 | 1.000 | 1.000 | 0.298 | 0.113 | 0.000 |
| naive-fusion | 0.488 | 0.403 | 0.824 | 0.920 | 0.334 | 0.283 | 0.493 |
| **inkspection** | **0.606** | **0.898** | **0.648** | 0.947 | **0.452** | **0.545** | 0.283 |

For comparison, the Core Coder's numbers before these fixes were F1 0.572, PR-AUC 0.798 and workload 0.685. The baselines do not change, because none of them uses typography or fusion.

Inkspection does have the lowest workload of the five systems, but it is still 65 %. The mechanism:
1. **Every clean receipt carries isolated single-modality signals.** 98.1 % of clean docs have at least one word with nSig ≥ 1. The sources are the vision false-positive rate (≈ 4 %/word × ~23 words), harmless artifacts (10 %/word, which push ela and noise up by 4) and typography noise (≈ 4.5 %). Each such word gets p ≈ σ(s − 0.5 − 2.5) ≈ 0.08–0.12, and noisy-OR over about 3 of them gives a **clean median doc score of 0.286** (quartiles 0.201 / 0.375, 90th percentile 0.474). Only 1.9 % of clean docs score 0, and only 6 % have a corroborated (nSig ≥ 2) word.
2. **About 17 % of forgeries have no corroborated word.** Of the forged docs, 17.3 % have max nSig ≤ 1: vendor edits 40, date edits 35, amount edits 16 and consistent edits 12, out of 597. Vendor edits can never trigger a rule, and a valid date edit with no typography hit leaves pixel-only evidence. These forgeries look exactly like an artifact, so they score in the same 0.2–0.3 band as clean docs.
3. **A 95 % recall target puts the threshold at the 5th percentile of forged scores, which is 0.267.** That is just below the clean median, so about half of the clean docs (52.1 %) are flagged. With 30 % forged, the workload is ≈ 0.3 × 0.95 + 0.7 × 0.52 ≈ 0.65.
4. **The workload depends on the recall target:**

   | target recall | inkspection workload | inkspection F1 |
   |---|---|---|
   | 0.80 | 0.264 | 0.820 |
   | 0.90 | 0.424 | 0.738 |
   | 0.95 | 0.648 | 0.606 |

   The baselines are worse for the same reason. Rules-only must flag everything (threshold 0), because about 20 % of forgeries break no rule.

**Conclusion for RESULTS.md:** this is a genuine trade-off, not a UI or calibration bug. The isolation penalty lowers each isolated signal, but noisy-OR still adds up several of them per document. RESULTS.md should report PR-AUC (threshold-free) alongside workload at more than one recall target. I did not tune any parameter for this.

## Ruling 3: typography false-positive mechanism

The cause is small reference sets, not the floor. With 8–13 words per class, the MAD × 1.4826 scale estimate is **biased low and noisy**:

| reference size n | E[sd estimate] | CV of the estimate | per-feature P(\|z\| > 2.5) | max of 4 features |
|---|---|---|---|---|
| 8 | 0.886 | 0.415 | 5.5 % | 20.2 % |
| 10 | 0.912 | 0.369 | 5.0 % | 18.4 % |
| 13 | 0.936 | 0.337 | 4.5 % | 16.9 % |
| 1000 | 1.000 | 0.037 | 1.15 % | 4.5 % |

The values come from a pure N(0,1) simulation with 20 000 draws per row. The z-scores have heavy tails (a ratio with a noisy denominator), so the per-feature rate is about 4× the nominal 1.24 %, and max-of-4 turns that into ≈ 18 %. The measured rates in the model were 17.6 % overall (amount 17.8 %, date 16.3 %, vendor 16.8 %), spread evenly over the four features.

I compared four fixes on 4 000 docs, half of them forged:

| method | clean word FP | tampered word TP |
|---|---|---|
| per-class median/MAD (old) | 16.7 % | 61.7 % |
| all words, median/MAD | 10.6 % | 71.5 % |
| per-class leave-one-out t → z | 4.5 % | 37.2 % |
| **all other words, leave-one-out t → z (adopted)** | **4.3 %** | **57.9 %** |

The adopted method holds the nominal false-positive rate and loses little detection power. The per-class split gave up half the data for nothing: in the generator all words share one font distribution.

## Integration check

I ran `PORT=8091 node scripts/serve.mjs` and stopped it afterwards.
- `/`, `index.html`, `css/style.css` and all 8 `src/ui/*.js` + 13 `src/sim/**/*.js` modules: **200**, with the correct MIME types (`text/html`, `text/css`, `text/javascript; charset=utf-8`).
- A missing file returns 404. Traversal attempts (`/../../Windows/win.ini`, `%2e%2e`) return 403. A malformed encoding returned 500 before the fix and 403 after it.
- `node scripts/check-imports.mjs` (new): **104 named and dynamic imports across `src/ui`, `src/sim` and `src/sim/agents` checked, 0 missing**. All sim modules and all UI modules except `main.js` load in Node. `main.js` touches the DOM at load time, so instead `node --check` passes on every file.
- The UI uses only API that exists: `createModel`, `step`, `runDocument`, `calibrate`, `exportCsv`, `thresholds`, `calibrated`, `history`, `adjudication`, `evidence.all()`, `EXPERIMENTS`, `runExperiment`, `PARAM_META`, `DEFAULT_PARAMS` and `SYSTEMS`.
- I could not drive a real browser in this stage, so the UI behaviour findings (#5–#9) come from reading the code.

## Tests

`node --test tests/` gives **35 tests, 35 pass, 0 fail**: the 31 existing tests plus 4 new ones.
- `fuseWord`: nSig = 0 gives p = 0, a guarded failure of 0.24 gives p = 0, sub-threshold multi-modality gives p = 0, and a zero-weight modality earns no corroboration.
- Misread-guarded failures on a clean doc give a doc score of 0.
- The clean typography FP rate on 400 docs is between 2 % and 8 %.
- `studentTwoSidedP` / `normalTwoSidedZ` match reference values.

Smoke run of E3 and E5 (5 reps × 200 docs, 8 s and 4 s), inkspection PR-AUC:
- E3: 0.914 at ocrErrorRate 0, 0.860 at 0.2. Rules-only drops from 0.642 to 0.291.
- E5: full 0.897, no-pix 0.785, no-typo 0.745, no-sem 0.782, no-corroboration 0.836.

`results/` was left empty for the Tester.
