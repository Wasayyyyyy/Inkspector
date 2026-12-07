# Stage 2a: Core Coder log

**Agent:** Claude (Opus 5.5) in Claude Code, role prompt `pipeline/prompts/02a-core-coder.md`.
**Scope:** `src/sim/**`, `tests/*.test.js`, `scripts/serve.mjs`, `scripts/run-experiments.mjs`.
I did not touch `index.html`, `css/` or `src/ui/`.

## Files created
| File | Contents |
|---|---|
| `src/sim/rng.js` | `createRng` (mulberry32, Box–Muller normal, int/chance/pick/shuffle/fork) |
| `src/sim/params.js` | `DEFAULT_PARAMS` (frozen, includes `tReview: 0.5`), `PARAM_META` (sliders, `showLayer` as `type:'choice'`) |
| `src/sim/stats.js` | helper: `median`, `robustStats` (median, MAD·1.4826 with floor), `sigmoid` (extra module, not in SPEC §1) |
| `src/sim/document.js` | `WORLD`, `generateDocument`, `injectForgery`, `generateSignals`, `formatAmount`, plus helpers (`isValidDate`, `formatDate`, `valueText`, `lineRow`, `isAmountKind`, `TYPO_FEATURES` …) |
| `src/sim/agents/orchestrator.js` | `EvidenceStore`, `OrchestratorAgent`, `createAgents`, `prepareDoc` |
| `src/sim/agents/vision.js` | `VisionAgent`, `VISION_CHECKS` |
| `src/sim/agents/ocr.js` | `OcrAgent`, `typographyZ` |
| `src/sim/agents/logic.js` | `LogicAgent`, `RULES`, `RULE_TEXT`, `evaluateRule`, `ruleScore` |
| `src/sim/agents/adjudicator.js` | `AdjudicatorAgent`, `fuseWord`, `adjudicate`, `tierFor` |
| `src/sim/baselines.js` | `SYSTEMS`, `scoreAllSystems` |
| `src/sim/metrics.js` | `confusion`, `prf`, `prAuc`, `rocAuc`, `ece`, `thresholdForRecall`, `meanCI` |
| `src/sim/model.js` | `createModel` (SPEC §9 API), plus `DocRun` and `runPipeline(doc, params, rng)` for tests |
| `src/sim/experiments.js` | `EXPERIMENTS` E1–E6, `runExperiment`, plus `paramsFor`, `rowsToCsv`, `METRICS` |
| `scripts/serve.mjs` | static server, port 8080 (`PORT` env overrides), MIME map, path-traversal guard, `/` → index.html |
| `scripts/run-experiments.mjs` | `[E1 …] [--reps N] [--docs N]` → `results/<E>.csv`, `results/summary.json` (also includes one default benchmark run) |
| `tests/rng.test.js`, `metrics.test.js`, `document.test.js`, `pipeline.test.js`, `model.test.js` | 31 tests |

## Design decisions
- **RNG streams.** `fork(label)` derives a child from the RNG's *seed* plus the label, not from its state, so forking never consumes parent numbers. The model forks `test` and `validation` from the seed, then forks `doc-<i>` per document, and inside each document forks `content`, `forged`, `forgery`, `signals`, `failures` and `agents`. As a result:
  (a) calibration cannot change the test documents (tested);
  (b) at a given seed, document *i* has the same receipt and forgery across parameter values, so sweeps use common random numbers, which lowers the variance of E1–E6.
- **One code path.** `DocRun` drives phases 1–5 for one document. The live model, `calibrate()` and the tests all use it.
- **Phase semantics.** `model.step()` runs the next phase's work and sets `model.phase` to the phase just executed:
  - Phase 2 lasts one tick per receipt line (vision agents). All OCR agents finish in the first phase-2 tick.
  - Phase 3 runs all 5 rule agents in a single tick.
  - Phase 4 runs the adjudicator and baselines and writes the history record.
  - Phase 5 is a one-tick "next document" marker.
  - `ticks` in the record counts all 5 phases (≈ 16.4 per document).
- **`summary()` recomputes document flags** from stored scores at the *current* thresholds, so documents stepped before calibration are judged at the same operating point. `record.flagged` keeps the value from when the record was written.
- **`runBenchmark` is synchronous** and calls `onProgress(done, n)` after every document; it returns `summary()`. A UI that needs repaints can loop `runDocument()` itself. `runExperiment` *awaits* `onProgress(...)`, so the UI can return a `setTimeout` promise there to yield (the core itself uses no timers).
- Evidence ids start at 1 for each document. Tier strings are `'High risk' | 'Review' | 'Clear'`.
- Classic ELA uses the same robust z as vision (doc median, MAD·1.4826, floor 0.5).

## Deviations / interpretations of SPEC (with reason)
1. **Typography reference = doc-wide, per class** (SPEC asks this to be logged). Amount words are compared with amount words. Date and vendor are compared with *all* non-amount words (labels, item names, date, vendor): "others" contains only 2 value words, too few for a z-score. Robust median/MAD is used so that several tampered amounts in a consistent edit do not mask each other.
2. **Edit-type weights** 50/20/15 % sum to 85 %, so I renormalised them (amount 58.8 %, date 23.5 %, vendor 17.6 %, before the consistent-edit upgrade).
3. **Odd number formats (R5)** must be representable in the format: a value printed as "12.3" means 12.30.
   - Freely edited amounts are rounded to the format's unit.
   - In a consistent edit, the item price is rounded *before* propagation. Propagated values (subtotal, tax …) get the odd format only if they already fit it; otherwise they print as 0.00, because rounding them would break the arithmetic the forger is keeping.
4. **Consistent edit** propagates by delta (subtotal += Δ, tax recomputed, total adjusted, change = cash − total; cash raised if change < 0). Inconsistencies left by an earlier edit therefore stay visible.
5. **OCR misreads** apply to amount words only. Date and vendor are always read correctly, as SPEC "non-numeric" was read. A misread changes one digit of the integer cents.
6. **R5 involved words** = odd-format amounts that OCR actually read (a format cannot be seen on an unread word).
7. **Artifacts** are decided in `generateDocument`, since they are a property of the paper. They are independent of tampering, as specified.
8. **E5 `no-corroboration`** sets only `corroborationBonus = 0`, as SPEC states. `isolationPenalty` stays.
9. The vision line-vs-doc rule is implemented as specified. Every receipt line has ≤ 2 words, so the doc-wide reference is always used in practice.

No exported signature from SPEC §2–§10 was changed. I only added extra exports.

## Tests
`node --test tests/` → **31 tests, 31 pass, 0 fail, ≈ 0.9 s.** They cover:
- **Clean documents:** a clean doc (forgeryRate 0, artifactRate 0, ocrErrorRate 0) is `Clear` with no semantic evidence. Over 200 such docs no rule ever fails, none reaches High risk, and ≥ 85 % are Clear.
- **Planted errors:**
  - an item-price error triggers exactly R1 (score 0.8, reason cites subtotal);
  - a total error triggers R2 and R3;
  - 31/02 triggers R4;
  - an odd format triggers R5 (score 0.6) on that word only.
- **pixelTraceStrength 0 + artifactRate 0:** copy-move and whiteout never fire. Vision hits on tampered words (3.8 %) match the clean-word false-positive rate (4.1 %). With strength 1, > 80 % of tampered words are seen.
- **Agent behaviour:**
  - misread guard: `likelyMisread`, reason text, score × misreadWeight; rules-only ignores the guard;
  - agentFailureRate 1 gives no evidence, ocrValue null, Clear tier, and classic ELA still works;
  - `fuseWord` arithmetic, and no evidence ⇒ p = 0;
  - the audit report format cites evidence ids.
- **Model:** phase sequence and tick counts; same seed ⇒ identical `summary()`, different seed ⇒ different; calibration leaves history alone and uses its own stream; CSV shape; 200 docs < 2 s.
- **Generation:** receipt invariants for 500 clean docs (plus layout bounds and unique ids); consistent edits keep the arithmetic valid.
- **Metrics** on hand-computed toy examples, including ties: confusion, prf, prAuc, rocAuc, ece, thresholdForRecall, meanCI.
- **Experiments:** E5 row count and CI ordering; ablation leaves the baselines unchanged.

## Sanity benchmark (default params, 200 test docs + 150 validation docs)
Runtime: **≈ 175 ms** for 350 documents in total (≈ 0.5 ms/doc). The experiment runner with E5, 2 reps and 60 docs takes 0.8 s.

**Seed 42 (the UI default):**

| system | F1 | PR-AUC | ROC-AUC | workload | recall | precision | word F1 | calibrated threshold |
|---|---|---|---|---|---|---|---|---|
| classic-ela | 0.456 | 0.333 | 0.547 | 0.965 | 1.000 | 0.295 | 0.183 | 0.319 |
| vision-only | 0.473 | 0.313 | 0.570 | 0.815 | 0.912 | 0.319 | 0.268 | 0.949 |
| rules-only | 0.444 | 0.315 | 0.571 | 1.000 | 1.000 | 0.285 | 0.084 | 0.000 |
| naive-fusion | 0.464 | 0.343 | 0.610 | 0.880 | 0.947 | 0.307 | 0.218 | 0.478 |
| inkspection | 0.452 | **0.704** | **0.813** | 0.955 | 0.982 | 0.293 | **0.411** | 0.224 |

Evidence per doc 10.5; ticks per doc 16.4.

**Mean of seeds 42–51 (10 runs × 200 docs):**

| system | F1 | PR-AUC | workload | recall | precision | word F1 |
|---|---|---|---|---|---|---|
| classic-ela | 0.461 | 0.343 | 0.946 | 0.961 | 0.303 | 0.185 |
| vision-only | 0.481 | 0.327 | 0.870 | 0.944 | 0.324 | 0.253 |
| rules-only | 0.459 | 0.368 | 1.000 | 1.000 | 0.298 | 0.113 |
| naive-fusion | 0.488 | 0.403 | 0.824 | 0.920 | 0.334 | 0.283 |
| **inkspection** | **0.572** | **0.798** | **0.685** | 0.932 | **0.420** | **0.514** |

On average inkspection is clearly best on every metric, with about twice the PR-AUC and the lowest review workload. Classic ELA and rules-only are lowest on F1, tied.

**Seed 42 is an unlucky draw, not a bug.** I investigated the mechanism:
- The validation batch held only 37 forged docs, so 95 % recall set the threshold at the 2nd-lowest forged score.
- The lowest validation forgeries were a valid date edit and a vendor edit with no typography trace. They leave **pixel-only** evidence, which the isolation penalty deliberately treats like a harmless artifact (p ≈ 0.1).
- To reach 95 % recall the threshold must drop below those documents, to 0.224, so workload rises to 95 %.
- This is a real trade-off of corroboration at a strict recall target, and a good point for RESULTS.md. I did not tune anything for it.

## Findings for the Reviewer / Tester (no change made)
- **Logistic floor.** A word with *some* evidence but no counted signal (nSig = 0, e.g. a misread-guarded rule failure of 0.24) still gets p = σ(raw − bias) ≈ 0.09. One guarded R1 failure attaches evidence to all items plus the subtotal (≈ 8 words), so noisy-OR adds ≈ 0.5 to a clean document's score. At document level the misread guard therefore does much less than intended: an unguarded isolated failure gives almost the same p (raw 0.3 vs 0.24).
  I tested a floor-subtracted logistic, p = (σ(raw − b) − σ(−b)) / (1 − σ(−b)). It is the continuous version of the SPEC's "no evidence ⇒ p = 0" fix. Over 10 seeds it raises inkspection F1 from 0.572 to 0.607 and PR-AUC from 0.798 to 0.830. I **reverted** it to keep ARCHITECTURE §5.7 as specified; the Reviewer can decide whether to adopt it. This matters for E3.
- **Typography false-positive rate.** At typoZThreshold 2.5, about 18 % of clean value words get typography evidence. This comes from max |z| over 4 features with a reference set of only 8–13 words. I checked alternatives: plain leave-one-out mean/sd gives 13–22 % and is no better.
- **Vision false-positive rate** is ≈ 4 % per word.
- **Clean documents at the uncalibrated tReview 0.5:** ≈ 10 % land in Review, when a vision and a typography false positive coincide on one word (corroborated false alarm). None reaches High risk.
- **Rules-only** gets a calibrated threshold of 0 at defaults. About 20 % of forgeries (vendor edits, consistent edits without R5) produce no rule failure, so 95 % recall forces flagging everything. Its F1 then equals the base-rate F1.

## Known limitations
- Calibration on 150 validation docs (≈ 45 forged) gives a noisy 95 %-recall threshold; F1 and workload vary a lot by seed. PR-AUC and ROC-AUC are threshold-free and stable. Use reps (E1–E6) and report CIs.
- `runBenchmark` is synchronous: the browser does not repaint during one benchmark unless the UI runs documents in chunks.
- Signals are synthetic (ARCHITECTURE §13).
