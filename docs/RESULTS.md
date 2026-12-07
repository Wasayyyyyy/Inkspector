# Inkspection-ABM — Experiment results (E1–E6)

This report covers the six experiments from ARCHITECTURE §10, run headless on the simulation core.
All numbers are **means over 10 repetitions with 95 % confidence intervals** (normal approximation,
written as `mean [lo, hi]` or `mean ± half-width`). The model behaves only as its synthetic signals
allow. These results show how the *decision architecture* behaves under stated assumptions, not
how accurate the real Inkspection system is on real receipts (see "Threats to validity").

## 1. Setup

| item | value |
|---|---|
| Command | `node scripts/run-experiments.mjs E1 E2 E3 E4 E5 E6 --reps 10 --docs 200`, then `node scripts/plot-results.mjs` |
| Repetitions | 10 per swept value; rep *r* uses seed 42 + *r* (seeds 42–51) |
| Documents | 200 test documents per run, plus a separate calibration batch of 150 validation documents (own RNG stream) |
| Base parameters | SPEC §3 defaults: forgeryRate 0.3, nEdits 1, consistentEditRate 0.3, pixelTraceStrength 0.7, typoTraceStrength 0.6, artifactRate 0.1, ocrErrorRate 0.05, agentFailureRate 0, z-thresholds 2.5, ocrConfMin 0.6, misreadWeight 0.3, signalThreshold 0.5, weights 1/1/1, corroborationBonus 1, isolationPenalty 0.5, bias 2.5, tHigh 0.85, **targetRecall 0.95** |
| Operating point | Every system's threshold is calibrated on its validation batch to reach 95 % recall, so all five are judged at the same point |
| Runtime | 90 s for all six experiments (≈ 0.5 ms per document), Node v26, Windows 11 |
| Raw data | `results/E1.csv` … `results/E6.csv`, `results/summary.json` |
| Extra diagnostics | `node scripts/run-diagnostics.mjs` → `results/diagnostics.json`, `results/E3-noguard.csv` (≈ 3 min) |

**Metrics.** Each figure has three panels:
- **F1 at the calibrated threshold.** This is the primary metric the brief asked for.
- **PR-AUC**, which does not depend on a threshold.
- **Review workload**, the share of all documents flagged for human review.

About 30 % of documents are forged. A system that flags everything therefore gets F1 = 2·0.3/1.3 ≈ **0.46** and PR-AUC ≈ **0.30**. Read these two values as the "no skill" level.

**Why F1 alone misleads here.** At a 95 % recall target, several baselines can only reach the
target by flagging (almost) everything:
- **Rules-only** calibrates to a threshold of 0 in every run, because about 20 % of forgeries break no rule.
- **Vision-only** gives a median score of 1.0 to clean and forged documents alike (see §8).

Their F1 then sits at the 0.46 floor and hardly moves, whatever the experiment does to them. PR-AUC shows the change in their ranking ability, so each section reports both.

**Systems and colours** (same as the app, `src/ui/theme.js`): Classic ELA (grey, dotted), Vision
only (amber, dashed), Rules only (blue, dash-dot), Naive fusion (pink, dashed), **Inkspection**
(green, solid).

## 2. E1 — Weak pixel traces (`pixelTraceStrength` 0 → 1)

![E1](../results/figures/E1.svg)

**Question.** Does Inkspection stay useful when an edit leaves no pixel trace (for example after a re-scan)?
**Expected.** Vision-only collapses at low values; semantics and typography keep Inkspection robust.

| strength | Inkspection F1 | Inkspection PR-AUC | Inkspection workload | Vision-only PR-AUC | best baseline PR-AUC |
|---|---|---|---|---|---|
| 0.0 | 0.496 ± 0.026 | 0.718 ± 0.026 | 0.825 ± 0.039 | 0.303 ± 0.018 | 0.378 (naive fusion) |
| 0.5 | 0.548 ± 0.039 | 0.855 ± 0.015 | 0.729 ± 0.060 | 0.303 ± 0.017 | 0.383 (naive fusion) |
| 1.0 | 0.684 ± 0.046 | 0.923 ± 0.013 | 0.525 ± 0.068 | 0.386 ± 0.019 | 0.452 (naive fusion) |

**Verdict: confirmed, with a caveat.**
- Vision-only is at chance level (PR-AUC ≈ 0.30) for every strength up to 0.5.
- Inkspection keeps a PR-AUC of 0.72 with **no pixel trace at all**, about twice the best baseline.
- At the strict 95 % recall point the picture is weaker. At strength 0 Inkspection's F1 (0.50) is only slightly above the no-skill 0.46, and it routes 83 % of documents to review.

**Mechanism.**
- With no pixel trace, an amount edit is still seen by typography (a shifted glyph feature) and by the rules (broken arithmetic) on the same word. Two modalities on one word earn the corroboration bonus.
- What gets lost are the edits that only pixels can see: vendor edits, and valid date edits without a typography hit. They now score like clean documents, so the 95 %-recall threshold has to drop.
- **Caveat:** vision-only is weak *even at strength 1* (PR-AUC 0.39). That is the artifact effect described in §8, not a lack of pixel signal.

## 3. E2 — Consistent forger (`consistentEditRate` 0 → 1)

![E2](../results/figures/E2.svg)

**Question.** What happens when the forger keeps the arithmetic valid?
**Expected.** Rules-only collapses; vision and typography carry detection.

| rate | Rules-only PR-AUC | Inkspection PR-AUC | Inkspection F1 | Inkspection workload |
|---|---|---|---|---|
| 0.0 | 0.406 ± 0.019 | 0.905 ± 0.014 | 0.609 ± 0.057 | 0.644 ± 0.098 |
| 0.5 | 0.348 ± 0.021 | 0.897 ± 0.012 | 0.595 ± 0.052 | 0.663 ± 0.080 |
| 1.0 | 0.308 ± 0.019 | 0.897 ± 0.012 | 0.605 ± 0.050 | 0.640 ± 0.063 |

**Verdict: confirmed.**
- Rules-only PR-AUC falls to the no-skill level (0.31).
- Inkspection is flat: its PR-AUC changes by −0.008, well inside the CIs.
- Rules-only F1 stays at 0.459 throughout, because it already flags every document at the 95 % recall target (see §1).

**Mechanism.**
- A consistent edit changes an item price and propagates the change to subtotal, tax, total and change, so 4–5 words are tampered.
- Each of those words carries its own pixel and typography trace. The edit is therefore *easier* for the corroborating system to see, even though the rules are silent (except R5 for the ≈ 25 % of edits with an odd number format).
- Inkspection F1 is identical at rates 0.4–0.6. This comes from common random numbers:
  - the documents that switch from amount-edit to consistent-edit are caught in both versions;
  - the threshold is set by the hardest forgeries (vendor and date edits), which this sweep does not touch.

## 4. E3 — OCR noise (`ocrErrorRate` 0 → 0.2)

![E3](../results/figures/E3.svg)
Diagnostic with the misread guard switched off: ![E3 no guard](../results/figures/E3-noguard.svg)

**Question.** Do OCR misreads cause false alarms, and does the misread guard contain them?
**Expected.** Rules-only false alarms rise; Inkspection's misread guard limits the damage.

| error rate | Rules-only PR-AUC | Inkspection PR-AUC | Inkspection F1 | Inkspection workload | Inkspection PR-AUC, guard **off** |
|---|---|---|---|---|---|
| 0.00 | 0.663 ± 0.038 | 0.914 ± 0.012 | 0.630 ± 0.049 | 0.608 ± 0.062 | 0.914 [0.903, 0.926] |
| 0.10 | 0.327 ± 0.023 | 0.889 ± 0.014 | 0.580 ± 0.049 | 0.695 ± 0.080 | 0.636 [0.610, 0.661] |
| 0.20 | 0.305 ± 0.022 | 0.868 ± 0.016 | 0.561 ± 0.049 | 0.732 ± 0.088 | 0.620 [0.590, 0.650] |

**Verdict: confirmed.**
- Rules-only loses almost all of its ranking power: PR-AUC drops from 0.66 to the no-skill 0.31 as clean receipts start failing rules.
- Inkspection loses 0.046 PR-AUC; its F1 drops by 0.07 and its workload rises by 0.12.
- The diagnostic run shows that the **guard itself** does the work. With `misreadWeight = 1` (no guard), Inkspection falls to 0.62 at a 20 % error rate, a loss of 0.29.
- The other systems are unaffected by design: Classic ELA and Vision-only do not read OCR output, and their lines are exactly flat.

**Mechanism.**
- A misread digit breaks R1, R2 or R3 on a *clean* receipt.
- The misread word has low OCR confidence (< 0.6), so the guard multiplies the rule score by 0.3. That gives 0.24, below the 0.5 signal threshold, so the rule failure does not count as a modality and adds nothing to the fused score.
- Rules-only has no guard and scores the same failure at 0.8.
- **Note:** Rules-only workload is ≈ 1.0 throughout, because it already flagged everything at 0 % noise. Its rising false alarms are visible only in PR-AUC.

## 5. E4 — Harmless artifacts (`artifactRate` 0 → 0.3)

![E4](../results/figures/E4.svg)

**Question.** Do stamps and folds cause false alarms, and does corroboration filter them?
**Expected.** ELA false positives rise; corroboration filters isolated signals.

| artifact rate | Classic ELA PR-AUC / workload | Vision-only PR-AUC | Inkspection PR-AUC | Inkspection F1 | Inkspection workload |
|---|---|---|---|---|---|
| 0.00 | 0.695 ± 0.022 / 0.822 | 0.762 ± 0.026 | 0.936 ± 0.012 | 0.716 ± 0.049 | 0.479 ± 0.062 |
| 0.03 | 0.381 ± 0.027 / 0.878 | 0.407 ± 0.022 | 0.921 ± 0.016 | 0.673 ± 0.077 | 0.547 ± 0.103 |
| 0.15 | 0.315 ± 0.019 / 0.958 | 0.323 ± 0.016 | 0.885 ± 0.020 | 0.590 ± 0.047 | 0.674 ± 0.091 |
| 0.30 | 0.308 ± 0.025 / 0.956 | 0.362 ± 0.026 | 0.827 ± 0.018 | 0.548 ± 0.041 | 0.750 ± 0.080 |

Diagnostic: Inkspection PR-AUC with corroboration switched off (`results/diagnostics.json`).

| artifact rate | full | bonus 0 | bonus 0 and isolation penalty 0 |
|---|---|---|---|
| 0.00 | 0.936 | 0.901 | 0.837 |
| 0.15 | 0.885 | 0.817 | 0.745 |
| 0.30 | 0.827 | 0.732 | 0.656 |
| loss 0 → 0.30 | **−0.109** | −0.169 | −0.181 |

**Verdict: confirmed.**
- Classic ELA and Vision-only collapse to near chance already at an artifact rate of 0.03, which is about one artifact in every other receipt.
- Inkspection loses 0.11 PR-AUC over the whole range. Its workload still rises from 48 % to 75 %.
- Switching corroboration off (bonus and isolation penalty) makes the loss about 1.7× larger.

**Mechanism.**
- An artifact raises ELA and noise on one word but leaves typography and arithmetic intact. It therefore appears as a single-modality (isolated) signal.
- The isolation penalty pushes such a word to p ≈ 0.1, while a real edit usually lights up two modalities on the same word and gets the bonus.
- The remaining robustness, even without corroboration, comes from the other two modalities: artifacts do not affect them.
- Vision-only PR-AUC rises a little again at high rates (0.32 → 0.36). Its scores are saturated near 1 for every document, so this is noise in a degenerate ranking, not a real recovery.

## 6. E5 — Ablation (one component switched off)

![E5](../results/figures/E5.svg)

**Question.** What does each part of Inkspection contribute?
**Expected.** The ablation shows each component's contribution.

| variant | Inkspection F1 | Inkspection PR-AUC | Inkspection workload |
|---|---|---|---|
| full | 0.606 ± 0.052 | **0.898 ± 0.011** | 0.648 ± 0.086 |
| no-pix (`wPix = 0`) | 0.507 ± 0.044 | 0.801 ± 0.031 | 0.868 ± 0.132 |
| no-typo (`wTypo = 0`) | 0.507 ± 0.024 | 0.774 ± 0.032 | 0.826 ± 0.043 |
| no-sem (`wSem = 0`) | 0.525 ± 0.040 | 0.786 ± 0.022 | 0.782 ± 0.086 |
| no-corroboration (bonus 0) | 0.589 ± 0.039 | 0.846 ± 0.017 | 0.662 ± 0.077 |

**Verdict: confirmed.**
- Removing any one modality costs 0.10–0.12 PR-AUC; typography is the largest single loss.
- Removing the corroboration bonus costs 0.05 PR-AUC, but its F1 and workload stay within the CIs of the full model.
  - The isolation penalty is still active in that variant, so corroboration is only partly removed (see the E4 diagnostic for the full removal).
- Every ablated variant still has more than twice the PR-AUC of the best baseline (naive fusion, 0.403).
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
| 0.00 | 0.606 ± 0.052 | 0.898 ± 0.011 | 0.648 ± 0.086 | 0.488 ± 0.019 | 0.403 ± 0.019 |
| 0.15 | 0.518 ± 0.027 | 0.807 ± 0.024 | 0.761 ± 0.072 | 0.488 ± 0.017 | 0.385 ± 0.018 |
| 0.30 | 0.497 ± 0.019 | 0.722 ± 0.027 | 0.823 ± 0.037 | 0.486 ± 0.020 | 0.388 ± 0.016 |

(The best baseline is naive fusion in every row.)

**Verdict: partly confirmed.**

What holds:
- The pipeline never crashes. The tests check failure rates of 0.3 and 1.0, a single failed OCR agent and a single failed vision agent.
- PR-AUC falls smoothly, with no cliff, and at a 30 % failure rate it is still almost twice the best baseline.

What does not hold:
- Inkspection is the system that **loses the most**: −0.18 PR-AUC and −0.11 F1.
- At the 95 % recall point, its F1 lead shrinks to ≈ 0.01, inside the CIs, from a failure rate of about 0.15 upward.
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
  | 0.80 | 0.820 [0.800, 0.840] | 0.265 | 0.496 (naive fusion) | 0.694 (vision-only) |
  | 0.90 | 0.738 [0.688, 0.788] | 0.424 | 0.487 (naive fusion) | 0.788 (naive fusion) |
  | 0.95 | 0.606 [0.554, 0.657] | 0.648 | 0.488 (naive fusion) | 0.824 (naive fusion) |

  About 17 % of forgeries have no word that two modalities agree on: 37 % of vendor edits, 23 % of date edits, 11 % of consistent edits and 7 % of amount edits. Corroboration treats these like a harmless artifact, so a 95 % recall target forces the threshold down into the clean-document range (clean median 0.29, 5th percentile of forged 0.27).
- **The single-modality baselines are weak at default settings.**
  - With `artifactRate = 0.1` per word, 91 % of clean receipts carry at least one artifact.
  - Vision-only aggregates per-word evidence with a noisy-OR, so its median document score is 1.0 for clean *and* forged receipts.
  - Classic ELA's medians are 0.80 vs 0.81.

  The margin between Inkspection and these baselines in E1, E2, E3, E5 and E6 is therefore partly a property of this default. E4 at artifact rate 0 shows the fairer comparison: Vision-only reaches PR-AUC 0.76 and Inkspection 0.94.
- **Common random numbers.** At a given seed, document *i* has the same receipt and forgery at every swept value. Lines are smoother than independent runs would give, and differences *between* adjacent points are more precise than the per-point CIs suggest.

## 9. Answer to the research question (ARCHITECTURE §1.3)

> *Under what conditions does cross-modal corroboration detect forgery better than any
> single-modality detector?*

In this model, corroboration wins in two situations:
- **Most edits leave traces in at least two modalities on the same word.** This is the case for amount edits and consistent edits, the most common forgery types here.
- **Single-modality false signals are common.** Harmless artifacts (E4) and OCR misreads (E3) both produce isolated signals, and the corroboration rule together with the misread guard suppresses them while still keeping detections that two modalities agree on.

Under these conditions Inkspection ranks forgeries about twice as well as any single detector (PR-AUC 0.90 vs ≤ 0.40). It loses less when a single modality is degraded: no pixel trace (E1), a consistent forger (E2), or noisy OCR (E3).

Corroboration gives **no** advantage on forgeries that only one modality can see:
- vendor edits;
- valid date edits without a typography hit.

To corroboration these look exactly like an artifact. At a strict 95 % recall target they set the threshold, and the review workload stays high (65 %). At a 90 % target it falls to 42 %, and at 80 % to 27 %.

The advantage also shrinks when agents fail (E6), because corroboration needs several agents to report on the same word.

Overall: cross-modal corroboration is the better detector when edits are multi-modal and false alarms are single-modal. It is not a substitute for a modality that is the only one able to see a given kind of edit.

## 10. Threats to validity

1. **The signals are synthetic.** Pixel, typography and OCR behaviour are numeric abstractions (SPEC §5.2), not measurements on images.
   - In the generator, a forgery leaves *independent* traces in each modality, and artifacts touch only pixels.
   - This independence is exactly what corroboration exploits. Real forgeries and real stamps may produce correlated signals, which would shrink the advantage.
2. **Baseline strength depends on the defaults.** The per-word artifact rate of 0.1 and the noisy-OR aggregation make Vision-only and Classic ELA close to chance (§8). Rules-only scores are coarse (0, 0.6 or 0.8).
   - The baselines are reasonable simple tools, not tuned competitors.
3. **The fusion parameters were not tuned.** The fusion weights, bonus, penalty, bias and thresholds are the SPEC defaults, fixed a priori. Nothing was tuned for these experiments.
   - Two changes were made during the build by the Reviewer stage, before any experiment: p = 0 when no modality is above the threshold, and the leave-one-out typography reference. Both are documented in SPEC §6 and `pipeline/logs/03-reviewer.md`.
4. **Calibration noise.** Each run calibrates on 150 validation documents (≈ 45 forged), so the 95 %-recall threshold is decided by 2–3 documents.
   - F1 and workload vary a lot between seeds (wide CIs); PR-AUC is far more stable.
5. **Sample size.** 10 reps × 200 documents per point. CIs use a normal approximation over 10 values, which is slightly too narrow (a t-interval with 9 degrees of freedom would be about 15 % wider).
6. **No real data.** Accuracy on real receipts belongs to the Python Inkspection system (e.g. on the Find-It-Again benchmark), not to this model.
