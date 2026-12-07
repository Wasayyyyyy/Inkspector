// Plots under the live model: running F1, review workload, score histogram, catch matrix.
import { lineChart, barChart, histogram } from './charts.js';
import { SYSTEM_ORDER, systemStyle, legendSwatchSvg, CLEAN_KEY } from './theme.js';
import { fmtPct } from './util.js';

const FORGERY_LABELS = {
  'amount-edit': 'Amount edit', 'consistent-edit': 'Consistent edit',
  'date-edit': 'Date edit', 'vendor-edit': 'Vendor edit',
};

export function renderLegend(root, systems) {
  root.innerHTML = systems
    .map((k) => `<li>${legendSwatchSvg(k)}<span>${systemStyle(k).label}</span></li>`)
    .join('');
}

/** Flag at the model's current thresholds (as model.summary() does), else the stored flag. */
function flaggedAt(model, r, sys) {
  const t = model?.thresholds?.[sys];
  const s = r.scores?.[sys];
  return t != null && s != null ? s >= t : !!r.flagged?.[sys];
}

function runningF1(model, history, systems) {
  const n = history.length;
  const every = Math.max(1, Math.ceil(n / 300));
  return systems.map((sys) => {
    let tp = 0, fp = 0, fn = 0;
    const points = [];
    history.forEach((r, i) => {
      const f = flaggedAt(model, r, sys);
      if (f && r.forged) tp++;
      else if (f && !r.forged) fp++;
      else if (!f && r.forged) fn++;
      if ((i + 1) % every === 0 || i === n - 1) {
        const d = 2 * tp + fp + fn;
        points.push({ x: i + 1, y: d ? (2 * tp) / d : 0 });
      }
    });
    return { key: sys, points };
  });
}

function catchMatrix(model, history, systems) {
  // Computed here (same definition as model.catchMatrix()) so it stays cheap during benchmarks.
  let cm = null;
  const counts = {};
  for (const r of history) {
    if (!r.forged) continue;
    for (const t of new Set(r.forgeryTypes || [])) {
      counts[t] ??= { n: 0 };
      counts[t].n++;
      for (const s of systems) counts[t][s] = (counts[t][s] || 0) + (flaggedAt(model, r, s) ? 1 : 0);
    }
  }
  if (!cm) {
    cm = {};
    for (const [t, c] of Object.entries(counts)) {
      cm[t] = {};
      for (const s of systems) cm[t][s] = c.n ? c[s] / c.n : null;
    }
  }
  return { cm, counts };
}

function renderCatchTable(root, model, history, systems) {
  const { cm, counts } = catchMatrix(model, history, systems);
  const types = ['amount-edit', 'consistent-edit', 'date-edit', 'vendor-edit']
    .concat(Object.keys(cm).filter((t) => !FORGERY_LABELS[t] && t !== 'none'));
  const head = `<thead><tr><th scope="col">Forgery type</th><th scope="col" class="num">n</th>${systems
    .map((s) => `<th scope="col" class="num"><span class="sys-dot" style="--c:${systemStyle(s).color}"></span>${systemStyle(s).label}</th>`)
    .join('')}</tr></thead>`;
  // Tint scaled to the observed range, not 0–100 %: most rates sit at 79–100 %, and a full-scale
  // tint made the table uniformly dark. The best rate in each row is set heavier.
  const seen = types.flatMap((t) => systems.map((s) => (counts[t]?.n ? cm[t]?.[s] : null))).filter((v) => v != null);
  const lo = seen.length ? Math.min(...seen) : 0;
  const span = seen.length ? Math.max(...seen) - lo : 0;
  const rows = types.map((t) => {
    const row = cm[t] || {};
    const n = counts[t]?.n ?? 0;
    const best = Math.max(...systems.map((s) => row[s] ?? -1));
    const cells = systems.map((s) => {
      const v = row[s];
      if (v == null || !n) return '<td class="num muted">–</td>';
      const k = span > 1e-9 ? (v - lo) / span : 1;
      return `<td class="num${v === best ? ' top' : ''}" style="--v:${k.toFixed(3)}">${fmtPct(v)}</td>`;
    }).join('');
    return `<tr><th scope="row">${FORGERY_LABELS[t] || t}</th><td class="num muted">${n}</td>${cells}</tr>`;
  }).join('');
  root.innerHTML = `<table class="catch"><caption class="sr-only">Share of forged documents flagged, by forgery type and system</caption>${head}<tbody>${rows}</tbody></table>`;
}

export function renderLivePlots(els, model, systems = SYSTEM_ORDER) {
  const history = model?.history || [];
  lineChart(els.f1, {
    series: history.length ? runningF1(model, history, systems) : [],
    xLabel: 'Documents processed', yLabel: 'F1 (running)', yMin: 0, yMax: 1,
    directLabels: true, markers: false, empty: 'Process documents to see F1',
  });

  const n = history.length;
  barChart(els.workload, {
    bars: systems.map((s) => ({ key: s, value: n ? history.filter((r) => flaggedAt(model, r, s)).length / n : null })),
    yLabel: 'Share routed to review', yMax: 1,
    valueFmt: (v) => `${Math.round(v * 100)}%`, yFmt: (v) => `${Math.round(v * 100)}%`,
    empty: 'No documents yet',
  });

  const forged = [], clean = [];
  for (const r of history) {
    const s = r.scores?.inkspection;
    if (s == null) continue;
    (r.forged ? forged : clean).push(s);
  }
  const p = model?.params || {};
  histogram(els.hist, {
    groups: [
      { label: 'Clean', values: clean, color: CLEAN_KEY, filled: false },
      { label: 'Forged', values: forged, color: systemStyle('inkspection').color, filled: true },
    ],
    bins: 20, xLabel: 'Inkspection document score', yLabel: 'Documents',
    markers: [
      { x: p.tReview, label: `t review ${p.tReview != null ? p.tReview.toFixed(2) : ''}` },
      { x: p.tHigh, label: `t high ${p.tHigh != null ? p.tHigh.toFixed(2) : ''}` },
    ],
    empty: 'No documents yet',
  });

  renderCatchTable(els.catch, model, history, systems);
}
