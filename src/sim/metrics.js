// Evaluation metrics (SPEC §8). Labels may be booleans or 0/1. Undefined ratios return 0.

const pos = (l) => l === true || l === 1;
const div = (a, b) => (b > 0 ? a / b : 0);

/** Confusion counts with "flagged" meaning score ≥ threshold. */
export function confusion(scores, labels, threshold) {
  const c = { tp: 0, fp: 0, tn: 0, fn: 0 };
  for (let i = 0; i < scores.length; i++) {
    const flagged = scores[i] >= threshold;
    if (pos(labels[i])) flagged ? c.tp++ : c.fn++;
    else flagged ? c.fp++ : c.tn++;
  }
  return c;
}

/** Accuracy, precision, recall, F1 from confusion counts. */
export function prf(c) {
  const precision = div(c.tp, c.tp + c.fp);
  const recall = div(c.tp, c.tp + c.fn);
  return {
    accuracy: div(c.tp + c.tn, c.tp + c.fp + c.tn + c.fn),
    precision,
    recall,
    f1: div(2 * precision * recall, precision + recall),
  };
}

/** Distinct score thresholds (descending) with cumulative tp/fp counts; ties are grouped. */
function cumulativeByThreshold(scores, labels) {
  const idx = scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a]);
  const out = [];
  let tp = 0;
  let fp = 0;
  for (let k = 0; k < idx.length; k++) {
    const i = idx[k];
    pos(labels[i]) ? tp++ : fp++;
    if (k === idx.length - 1 || scores[idx[k + 1]] !== scores[i]) out.push({ t: scores[i], tp, fp });
  }
  return out;
}

/** Average precision: Σ (R_k − R_{k−1}) · P_k over distinct thresholds. 0 if no positives. */
export function prAuc(scores, labels) {
  const nPos = labels.filter(pos).length;
  if (nPos === 0) return 0;
  let ap = 0;
  let prevRecall = 0;
  for (const { tp, fp } of cumulativeByThreshold(scores, labels)) {
    const recall = tp / nPos;
    ap += (recall - prevRecall) * (tp / (tp + fp));
    prevRecall = recall;
  }
  return ap;
}

/** ROC AUC = P(score_pos > score_neg) + ½ P(tie). 0.5 when a class is missing. */
export function rocAuc(scores, labels) {
  const nPos = labels.filter(pos).length;
  const nNeg = labels.length - nPos;
  if (nPos === 0 || nNeg === 0) return 0.5;
  // Trapezoids between consecutive ROC points (ties count ½), summed in integer counts and
  // divided once: summing fractions could overshoot 1 by rounding (1.0000000000000004).
  let area = 0;
  let prevTp = 0;
  let prevFp = 0;
  for (const { tp, fp } of cumulativeByThreshold(scores, labels)) {
    area += (fp - prevFp) * (tp + prevTp);
    prevTp = tp;
    prevFp = fp;
  }
  return area / (2 * nPos * nNeg);
}

/** Expected calibration error with equal-width bins on [0,1]. */
export function ece(probs, labels, bins = 10) {
  const n = probs.length;
  if (n === 0) return 0;
  const count = new Array(bins).fill(0);
  const conf = new Array(bins).fill(0);
  const acc = new Array(bins).fill(0);
  for (let i = 0; i < n; i++) {
    const p = Math.min(1, Math.max(0, probs[i]));
    const b = Math.min(bins - 1, Math.floor(p * bins));
    count[b]++;
    conf[b] += p;
    acc[b] += pos(labels[i]) ? 1 : 0;
  }
  let e = 0;
  for (let b = 0; b < bins; b++) {
    if (count[b] > 0) e += (count[b] / n) * Math.abs(acc[b] / count[b] - conf[b] / count[b]);
  }
  return e;
}

/**
 * Highest threshold t such that recall(score ≥ t) ≥ targetRecall: the k-th highest positive
 * score with k = ceil(target · nPos). Returns 0.5 when there are no positives.
 */
export function thresholdForRecall(scores, labels, targetRecall) {
  const posScores = scores.filter((_, i) => pos(labels[i])).sort((a, b) => b - a);
  if (posScores.length === 0) return 0.5;
  const k = Math.min(posScores.length, Math.max(1, Math.ceil(targetRecall * posScores.length - 1e-9)));
  return posScores[k - 1];
}

/** Mean with a 95 % normal-approximation confidence interval. */
export function meanCI(values) {
  const n = values.length;
  if (n === 0) return { mean: 0, lo: 0, hi: 0 };
  const mean = values.reduce((s, v) => s + v, 0) / n;
  if (n === 1) return { mean, lo: mean, hi: mean };
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1);
  const half = 1.96 * Math.sqrt(variance / n);
  return { mean, lo: mean - half, hi: mean + half };
}
