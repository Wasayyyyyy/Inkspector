# Inkspection-ABM — Experiment results (E1–E6)

This report covers the six experiments from ARCHITECTURE §10, run headless on the simulation core.
All numbers are **means over 10 repetitions with 95 % confidence intervals** (normal approximation,
written as `mean [lo, hi]` or `mean ± half-width`).

**Data (stage 6).** The receipts are real: every document copies the shop, date, items and amounts
of a genuine receipt from the *Find it again!* forgery dataset (ICDAR 2023, built on SROIE), and
forgeries are drawn in the dataset's own mix of edit types (`data/README.md`). The pixel,
typography and OCR clues are still **synthetic**: no image is analysed. These results show how the
*decision architecture* behaves on real receipt contents under stated signal assumptions, not how
accurate the real Inkspection system is on real images (see "Threats to validity"). They replace
the earlier results on synthetic receipts; the two sets are not mixed anywhere.

## 1. Setup

| item | value |
|---|---|
| Command | `node scripts/run-experiments.mjs E1 E2 E3 E4 E5 E6 --reps 10 --docs 200`, then `node scripts/plot-results.mjs` |
| Data | `data/receipts.json` from `node scripts/import-findit.mjs`: 197 genuine receipt templates with English shop and item names. Calibration receipts come from the dataset's train + val templates (146), test receipts from its test templates (51) |
| Repetitions | 10 per swept value; rep *r* uses seed 42 + *r* (seeds 42–51) |
| Documents | 200 test documents per run, plus a separate calibration batch of 150 validation documents (own RNG stream, own templates) |
| Base parameters | SPEC §3 defaults: **forgeryRate 0.165** and **consistentEditRate 0.37** (both from the dataset), nEdits 1, pixelTraceStrength 0.7, typoTraceStrength 0.6, artifactRate 0.1, ocrErrorRate 0.05, agentFailureRate 0, z-thresholds 2.5, ocrConfMin 0.6, misreadWeight 0.3, signalThreshold 0.5, weights 1/1/1, corroborationBonus 1, isolationPenalty 0.5, bias 2.5, tHigh 0.85, **targetRecall 0.95** |
| Forgery mix | amount (incl. consistent) 57.5 %, date 35.4 %, vendor 7.1 % (dataset train + val) |
| Operating point | Every system's threshold is calibrated on its validation batch to reach 95 % recall, so all five are judged at the same point |
| Runtime | 104 s for all six experiments (≈ 0.4 ms per document), Node v24, Windows 11 |
| Raw data | `results/E1.csv` … `results/E6.csv`, `results/summary.json` |
| Extra diagnostics | `node scripts/run-diagnostics.mjs` → `results/diagnostics.json`, `results/E3-noguard.csv` (≈ 3 min) |

**Metrics.** Each figure has three panels:
- **F1 at the calibrated threshold.** This is the primary metric the brief asked for.
- **PR-AUC**, which does not depend on a threshold.
- **Review workload**, the share of all documents flagged for human review.

About 16.5 % of documents are forged, as in the dataset. A system that flags everything therefore
gets F1 = 2·0.165/1.165 ≈ **0.28** and PR-AUC ≈ **0.165**. Read these two values as the "no skill"
level.

**Real receipts are short.** The kept templates hold 1–9 items (mean 1.9; the synthetic generator
used 3–8), so a receipt has about 16 words. This matters for the pixel and typography checks, which
compare each word with the rest of its own receipt (§3, §8).

**Why F1 alone misleads here.** At a 95 % recall target, several baselines can only reach the
target by flagging (almost) everything:
- **Rules-only** calibrates to a threshold of 0 in every run, because 33 % of forgeries break no rule (most date edits produce a valid date, and vendor and consistent edits keep the arithmetic).
- **Vision-only** gives a median score of 1.0 to clean and forged documents alike (see §8).

Their F1 then sits near the 0.28 floor and hardly moves, whatever the experiment does to them. PR-AUC shows the change in their ranking ability, so each section reports both.

**Systems and colours** (same as the app, `src/ui/theme.js`): Classic ELA (grey, dotted), Vision
only (amber, dashed), Rules only (blue, dash-dot), Naive fusion (pink, dashed), **Inkspection**
(green, solid).

## 2. E1 — Weak pixel traces (`pixelTraceStrength` 0 → 1)

![E1](../results/figures/E1.svg)

**Question.** Does Inkspection stay useful when an edit leaves no pixel trace (for example after a re-scan)?
**Expected.** Vision-only collapses at low values; semantics and typography keep Inkspection robust.

| strength | Inkspection F1 | Inkspection PR-AUC | Inkspection workload | Vision-only PR-AUC | best baseline PR-AUC |
|---|---|---|---|---|---|
| 0.0 | 0.330 ± 0.039 | 0.587 ± 0.063 | 0.750 ± 0.062 | 0.174 ± 0.030 | 0.274 (naive fusion) |
| 0.5 | 0.410 ± 0.057 | 0.772 ± 0.044 | 0.569 ± 0.095 | 0.184 ± 0.027 | 0.297 (naive fusion) |
| 1.0 | 0.591 ± 0.128 | 0.888 ± 0.029 | 0.396 ± 0.116 | 0.251 ± 0.042 | 0.370 (naive fusion) |

**Verdict: confirmed, with a caveat.**
- Vision-only is at chance level (PR-AUC ≈ 0.18, no-skill 0.165) for every strength up to 0.5.
- Inkspection keeps a PR-AUC of 0.59 with **no pixel trace at all**, about twice the best baseline (0.27).
- At the strict 95 % recall point the picture is weaker. At strength 0 Inkspection's F1 (0.33) is only slightly above the no-skill 0.28, and it routes 75 % of documents to review.

**Mechanism.**
- With no pixel trace, an amount edit is still seen by typography (a shifted glyph feature) and by the rules (broken arithmetic) on the same word. Two modalities on one word earn the corroboration bonus.
- What gets lost are the edits that only pixels can see: vendor edits, and valid date edits without a typography hit. Date edits are 35 % of the real mix, so this loss is larger than with the synthetic mix (24 %): Inkspection loses 0.30 PR-AUC from strength 1 to 0.
- **Caveat:** vision-only is weak *even at strength 1* (PR-AUC 0.25). That is the artifact effect described in §8, not a lack of pixel signal.

## 3. E2 — Consistent forger (`consistentEditRate` 0 → 1)

![E2](../results/figures/E2.svg)

**Question.** What happens when the forger keeps the arithmetic valid?
**Expected.** Rules-only collapses; vision and typography carry detection.

| rate | Rules-only PR-AUC | Inkspection PR-AUC | Inkspection F1 | Inkspection workload | best baseline PR-AUC |
|---|---|---|---|---|---|
| 0.0 | 0.305 ± 0.043 | 0.872 ± 0.035 | 0.495 ± 0.095 | 0.487 ± 0.116 | 0.387 (naive fusion) |
| 0.5 | 0.237 ± 0.044 | 0.824 ± 0.037 | 0.484 ± 0.076 | 0.468 ± 0.093 | 0.303 (naive fusion) |
| 1.0 | 0.195 ± 0.035 | 0.797 ± 0.040 | 0.434 ± 0.058 | 0.531 ± 0.075 | 0.239 (naive fusion) |

(The dataset's own rate, 0.37, is the default; E5 "full" is that point.)

**Verdict: partly confirmed.**
- Rules-only PR-AUC falls to near the no-skill level (0.20 vs 0.165). Its F1 stays at 0.28–0.30 throughout, because it already flags every document at the 95 % recall target (see §1).
- Inkspection still ranks forgeries about 3× better than the best baseline at every rate (0.80 vs 0.24 at rate 1).
- **But Inkspection is no longer flat:** it loses 0.07 PR-AUC and 0.06 F1 from rate 0 to 1. On the synthetic receipts it lost only 0.008. This is a new result of using real receipts.

**Mechanism.**
- A consistent edit changes an item price and propagates the change to subtotal, (tax,) total and change, so about 4 words are tampered, each with its own pixel and typography trace.
- On a real receipt with 1 item, those 4 words are 30 % of the receipt (18 % with 4+ items). The vision checks compare a word with the median and spread of *its own receipt*, and the typography check with the other words of the receipt. When a third of the words carry a trace, the reference shifts towards them and each tampered word stands out less. Measured on consistent edits only (forgeryRate 1 and consistentEditRate 1, other parameters at their defaults; seeds 42–46, 1 129 documents):

  | items on receipt | share of words tampered | vision hit rate per tampered word | typography hit rate |
  |---|---|---|---|
  | 1 | 0.30 | 0.66 | 0.35 |
  | 2–3 | 0.24 | 0.76 | 0.44 |
  | 4+ (only 17 documents) | 0.18 | 0.83 | 0.48 |

- So 25 % of consistent edits end up with no word that two modalities agree on (11 % on synthetic receipts, §8). The forger's edit is spread over a large share of a short receipt, which is exactly what weakens a within-document reference.

## 4. E3 — OCR noise (`ocrErrorRate` 0 → 0.2)

![E3](../results/figures/E3.svg)
Diagnostic with the misread guard switched off: ![E3 no guard](../results/figures/E3-noguard.svg)

**Question.** Do OCR misreads cause false alarms, and does the misread guard contain them?
**Expected.** Rules-only false alarms rise; Inkspection's misread guard limits the damage.

| error rate | Rules-only PR-AUC | Inkspection PR-AUC | Inkspection F1 | Inkspection workload | Inkspection PR-AUC, guard **off** |
|---|---|---|---|---|---|
| 0.00 | 0.609 ± 0.064 | 0.843 ± 0.034 | 0.500 ± 0.082 | 0.453 ± 0.094 | 0.843 [0.809, 0.877] |
| 0.10 | 0.212 ± 0.038 | 0.828 ± 0.034 | 0.458 ± 0.084 | 0.533 ± 0.122 | 0.600 [0.539, 0.661] |
| 0.20 | 0.183 ± 0.033 | 0.803 ± 0.031 | 0.436 ± 0.080 | 0.553 ± 0.109 | 0.560 [0.492, 0.628] |

**Verdict: confirmed.**
- Rules-only loses almost all of its ranking power: PR-AUC drops from 0.61 to 0.18, close to the no-skill 0.165, as clean receipts start failing rules.
- Inkspection loses 0.040 PR-AUC; its F1 drops by 0.06 and its workload rises by 0.10.
- The diagnostic run shows that the **guard itself** does the work. With `misreadWeight = 1` (no guard), Inkspection falls to 0.56 at a 20 % error rate, a loss of 0.28, about seven times as much.
- The other systems are unaffected by design: Classic ELA and Vision-only do not read OCR output, and their lines are exactly flat.

**Mechanism.**
- A misread digit breaks R1, R2 or R3 on a *clean* receipt.
- The misread word has low OCR confidence (< 0.6), so the guard multiplies the rule score by 0.3. That gives 0.24, below the 0.5 signal threshold, so the rule failure does not count as a modality and adds nothing to the fused score.
- Rules-only has no guard and scores the same failure at 0.8.
- **Note:** Rules-only workload is 1.0 at 0 % noise (it flags everything) and *falls* to 0.89 at 20 %: misreads give clean receipts rule scores, the calibrated threshold rises above 0, and some receipts drop below it. Its rising false alarms are visible in PR-AUC.

## 5. E4 — Harmless artifacts (`artifactRate` 0 → 0.3)

![E4](../results/figures/E4.svg)

**Question.** Do stamps and folds cause false alarms, and does corroboration filter them?
**Expected.** ELA false positives rise; corroboration filters isolated signals.

| artifact rate | Classic ELA PR-AUC / workload | Vision-only PR-AUC | Inkspection PR-AUC | Inkspection F1 | Inkspection workload |
|---|---|---|---|---|---|
| 0.00 | 0.549 ± 0.063 / 0.775 | 0.611 ± 0.061 | 0.899 ± 0.034 | 0.674 ± 0.132 | 0.305 ± 0.108 |
| 0.03 | 0.263 ± 0.041 / 0.806 | 0.297 ± 0.042 | 0.885 ± 0.038 | 0.540 ± 0.128 | 0.440 ± 0.120 |
| 0.15 | 0.200 ± 0.041 / 0.935 | 0.192 ± 0.033 | 0.826 ± 0.035 | 0.421 ± 0.104 | 0.618 ± 0.146 |
| 0.30 | 0.176 ± 0.027 / 0.918 | 0.213 ± 0.032 | 0.753 ± 0.044 | 0.377 ± 0.047 | 0.624 ± 0.063 |

Diagnostic: Inkspection PR-AUC with corroboration switched off (`results/diagnostics.json`).

| artifact rate | full | bonus 0 | bonus 0 and isolation penalty 0 |
|---|---|---|---|
| 0.00 | 0.899 | 0.861 | 0.789 |
| 0.15 | 0.826 | 0.758 | 0.655 |
| 0.30 | 0.753 | 0.655 | 0.547 |
| loss 0 → 0.30 | **−0.146** | −0.206 | −0.242 |

**Verdict: confirmed.**
- Classic ELA and Vision-only lose half their PR-AUC already at an artifact rate of 0.03 (about one artifact in every other receipt) and are near chance from 0.15.
- Inkspection loses 0.15 PR-AUC over the whole range. Its workload still rises from 31 % to 62 %.
- Switching corroboration off (bonus and isolation penalty) makes the loss about 1.7× larger.

**Mechanism.**
- An artifact raises ELA and noise on one word but leaves typography and arithmetic intact. It therefore appears as a single-modality (isolated) signal.
- The isolation penalty pushes such a word to p ≈ 0.1, while a real edit usually lights up two modalities on the same word and gets the bonus.
- The remaining robustness, even without corroboration, comes from the other two modalities: artifacts do not affect them.
- Vision-only PR-AUC rises a little again at high rates (0.19 → 0.21). Its scores are saturated near 1 for every document, so this is noise in a degenerate ranking, not a real recovery.

## 6. E5 — Ablation (one component switched off)

![E5](../results/figures/E5.svg)

**Question.** What does each part of Inkspection contribute?
**Expected.** The ablation shows each component's contribution.

| variant | Inkspection F1 | Inkspection PR-AUC | Inkspection workload |
|---|---|---|---|
| full | 0.482 ± 0.088 | **0.837 ± 0.034** | 0.495 ± 0.114 |
| no-pix (`wPix = 0`) | 0.370 ± 0.104 | 0.756 ± 0.051 | 0.795 ± 0.205 |
| no-typo (`wTypo = 0`) | 0.352 ± 0.058 | 0.714 ± 0.044 | 0.708 ± 0.089 |
| no-sem (`wSem = 0`) | 0.350 ± 0.049 | 0.641 ± 0.049 | 0.685 ± 0.078 |
| no-corroboration (bonus 0) | 0.461 ± 0.078 | 0.790 ± 0.040 | 0.510 ± 0.102 |

**Verdict: confirmed.**
- Removing any one modality costs 0.08–0.20 PR-AUC. **Semantics is now the largest single loss** (−0.20; typography was the largest on synthetic receipts). Real receipts are short, so the within-receipt pixel and typography references are weaker (§3), and the rules carry more of the detection.
- Removing the corroboration bonus costs 0.05 PR-AUC, but its F1 and workload stay within the CIs of the full model.
  - The isolation penalty is still active in that variant, so corroboration is only partly removed (see the E4 diagnostic for the full removal).
- Every ablated variant still has about twice the PR-AUC of the best baseline (naive fusion, 0.324) or more.
- The baselines do not change across variants, as expected.

**Mechanism.** No modality dominates. Each one covers forgeries the others cannot see:
- pixels cover vendor and valid date edits;
- typography covers edits made without a pixel trace;
- rules cover amount edits.

What makes the full model strong is that they agree on the same word.

## 7. E6 — Agent failure (`agentFailureRate` 0 → 0.3)

![E6](../results/figures/E6.svg)

**Question.** Does the pipeline degrade gracefully when agents drop out?
**Expected.** Graceful degradation compared with the single-modality baselines.

| failure rate | Inkspection F1 | Inkspection PR-AUC | Inkspection workload | best baseline F1 | best baseline PR-AUC |
|---|---|---|---|---|---|
| 0.00 | 0.482 ± 0.088 | 0.837 ± 0.034 | 0.495 ± 0.114 | 0.327 ± 0.047 | 0.324 ± 0.060 |
| 0.15 | 0.353 ± 0.042 | 0.730 ± 0.037 | 0.697 ± 0.079 | 0.327 ± 0.048 | 0.316 ± 0.056 |
| 0.30 | 0.333 ± 0.045 | 0.637 ± 0.028 | 0.757 ± 0.079 | 0.309 ± 0.047 | 0.293 ± 0.044 |

(The best baseline is naive fusion in every row.)

**Verdict: partly confirmed.**

What holds:
- The pipeline never crashes. The tests check failure rates of 0.3 and 1.0, a single failed OCR agent and a single failed vision agent.
- PR-AUC falls smoothly, with no cliff, and at a 30 % failure rate it is still about twice the best baseline (0.64 vs 0.29).

What does not hold:
- Inkspection is the system that **loses the most**: −0.20 PR-AUC and −0.15 F1.
- At the 95 % recall point, its F1 lead shrinks from 0.16 to 0.03 at a failure rate of 0.15 and 0.02 at 0.3, inside the CIs from about 0.15 upward.
- The baselines look "robust" only because they have little to lose:
  - Classic ELA ignores agent failures by design;
  - Vision-only is already saturated by artifacts;
  - Rules-only already flags everything.

**Mechanism.**
- Corroboration needs at least two modalities on the same word.
- A failed OCR agent removes that line's typography evidence and leaves its words unread, so every rule touching the line is skipped.
- A failed vision agent removes one of five pixel checks.
- Each failure therefore turns some corroborated words into isolated ones, and the isolation penalty then suppresses them.

## 8. Cross-cutting observations

- **Workload depends on the recall target.** This is a real trade-off, not a bug. Default parameters, 10 seeds:

  | target recall | Inkspection F1 | Inkspection workload | best baseline F1 | lowest baseline workload |
  |---|---|---|---|---|
  | 0.80 | 0.749 [0.682, 0.816] | 0.162 | 0.359 (naive fusion) | 0.581 (vision-only) |
  | 0.90 | 0.601 [0.497, 0.706] | 0.324 | 0.336 (naive fusion) | 0.700 (naive fusion) |
  | 0.95 | 0.482 [0.394, 0.571] | 0.495 | 0.327 (naive fusion) | 0.771 (naive fusion) |

  About 20 % of forgeries have no word that two modalities agree on: 58 % of vendor edits, 25 % of consistent edits, 26 % of date edits and 3 % of amount edits. Corroboration treats these like a harmless artifact, so a 95 % recall target forces the threshold down into the clean-document range (clean median 0.20, 5th percentile of forged 0.19).
- **The single-modality baselines are weak at default settings.**
  - With `artifactRate = 0.1` per word, 81 % of clean receipts carry at least one artifact.
  - Vision-only aggregates per-word evidence with a noisy-OR, so its median document score is 1.0 for clean *and* forged receipts.
  - Classic ELA's medians are 0.71 vs 0.73.

  The margin between Inkspection and these baselines in E1, E2, E3, E5 and E6 is therefore partly a property of this default. E4 at artifact rate 0 shows the fairer comparison: Vision-only reaches PR-AUC 0.61, naive fusion 0.64 and Inkspection 0.90.
- **Short receipts weaken within-receipt references.** Real receipts carry about 16 words. Pixel and typography checks judge a word against its own receipt, so edits that touch several words (consistent edits) partly hide themselves (§3). This effect did not show on the longer synthetic receipts.
- **Common random numbers.** At a given seed, document *i* has the same receipt and forgery at every swept value. Lines are smoother than independent runs would give, and differences *between* adjacent points are more precise than the per-point CIs suggest.

## 9. Answer to the research question (ARCHITECTURE §1.3)

> *Under what conditions does cross-modal corroboration detect forgery better than any
> single-modality detector?*

In this model, on real receipt contents and the real mix of forgery types, corroboration wins in two situations:
- **Most edits leave traces in at least two modalities on the same word.** This is the case for amount edits, the most common forgery type in the dataset.
- **Single-modality false signals are common.** Harmless artifacts (E4) and OCR misreads (E3) both produce isolated signals, and the corroboration rule together with the misread guard suppresses them while still keeping detections that two modalities agree on.

Under these conditions Inkspection ranks forgeries about 2.6 times as well as any single detector (PR-AUC 0.84 vs ≤ 0.32). It keeps a clear lead when a single modality is degraded: no pixel trace (E1), noisy OCR (E3), a consistent forger (E2).

Corroboration gives **no** advantage on forgeries that only one modality can see:
- vendor edits;
- valid date edits without a typography hit.

To corroboration these look exactly like an artifact. Date edits are a third of real forgeries, so at a strict 95 % recall target they set the threshold, and the review workload stays at 50 %. At a 90 % target it falls to 32 %, and at 80 % to 16 %.

The advantage also shrinks when agents fail (E6), because corroboration needs several agents to report on the same word, and when an edit is spread over a large share of a short receipt (E2), because the within-receipt reference then absorbs it.

Overall: cross-modal corroboration is the better detector when edits are multi-modal and false alarms are single-modal. It is not a substitute for a modality that is the only one able to see a given kind of edit.

## 10. Threats to validity

1. **The signals are synthetic.** The receipts' contents and the forgery mix are real, but pixel, typography and OCR behaviour are numeric abstractions (SPEC §5.2), not measurements on the images.
   - In the generator, a forgery leaves *independent* traces in each modality, and artifacts touch only pixels.
   - This independence is exactly what corroboration exploits. Real forgeries and real stamps may produce correlated signals, which would shrink the advantage.
2. **The receipt data is a filtered subset.** 197 of 825 genuine receipts survived the import (`data/README.md`): receipts whose item amounts could be matched to their printed total and whose shop and item names are in English (receipts with Malay names were dropped for presentation). Receipts with discounts, many items, or column layouts are under-represented, so the kept receipts are shorter and simpler than the dataset as a whole. The forgery mix maps the dataset's entity types to the model's edit types (Metadata → date edit), and 13 "Other" regions have no counterpart.
3. **Baseline strength depends on the defaults.** The per-word artifact rate of 0.1 and the noisy-OR aggregation make Vision-only and Classic ELA close to chance (§8). Rules-only scores are coarse (0, 0.6 or 0.8).
   - The baselines are reasonable simple tools, not tuned competitors.
4. **The fusion parameters were not tuned.** The fusion weights, bonus, penalty, bias and thresholds are the SPEC defaults, fixed a priori. Nothing was tuned for these experiments, before or after the switch to real data.
   - Two changes were made during the build by the Reviewer stage, before any experiment: p = 0 when no modality is above the threshold, and the leave-one-out typography reference. Both are documented in SPEC §6 and `pipeline/logs/03-reviewer.md`.
5. **Calibration noise.** Each run calibrates on 150 validation documents (≈ 25 forged at the dataset's 16.5 %), so the 95 %-recall threshold is decided by one or two documents. Inkspection's calibrated threshold ranges from 0.11 to 0.38 across the 10 seeds, and the realised test recall is 0.92 rather than 0.95.
   - F1 and workload vary a lot between seeds (wide CIs); PR-AUC is far more stable.
6. **Sample size.** 10 reps × 200 documents per point (≈ 33 forged). CIs use a normal approximation over 10 values, which is slightly too narrow (a t-interval with 9 degrees of freedom would be about 15 % wider).
7. **No real-image accuracy.** Accuracy on real receipt *images* belongs to the Python Inkspection system (e.g. on the Find it again! benchmark), not to this model.
