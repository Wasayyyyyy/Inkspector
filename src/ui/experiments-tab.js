// "Experiments" tab: E1–E6 as metric vs swept value per system, with 95 % CI bands.
// Two sources (surface brief §10.1): Saved results (the committed headless runs in results/E*.csv,
// the numbers in RESULTS.md; the default) and Run live (a fresh run in the browser). The plot title
// always names the source and its sample size, and the two are never mixed.
import { lineChart } from './charts.js';
import { SYSTEM_ORDER, systemStyle } from './theme.js';
import { $, downloadText, toCsv, normalizeProgress, fmtNum, nextFrame } from './util.js';

const METRIC_LABELS = {
  f1: 'F1', prAuc: 'PR-AUC', workload: 'Review workload', recall: 'Recall', precision: 'Precision',
};

/** Parse a results/E*.csv file (experiment,param,value,system,metric,mean,lo,hi). */
function parseResultsCsv(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const cols = head.split(',');
  return lines.filter(Boolean).map((line) => {
    const cells = line.split(',');
    const r = Object.fromEntries(cols.map((c, i) => [c, cells[i]]));
    const num = Number(r.value);
    return {
      ...r,
      value: r.value !== '' && Number.isFinite(num) ? num : r.value,
      mean: Number(r.mean), lo: Number(r.lo), hi: Number(r.hi),
    };
  });
}

export function initExperimentsTab({ EXPERIMENTS, runExperiment, getBaseParams, systems = SYSTEM_ORDER }) {
  const sel = $('#exp-select');
  const reps = $('#exp-reps');
  const docs = $('#exp-docs');
  const metricSel = $('#exp-metric');
  const runBtn = $('#exp-run');
  const csvBtn = $('#exp-csv');
  const prog = $('#exp-progress');
  const status = $('#exp-status');
  const canvas = $('#exp-plot');
  const title = $('#exp-plot-title');
  const tableWrap = $('#exp-table');
  const desc = $('#exp-desc');
  const liveOnly = $('#exp-live-only');
  const savedNote = $('#exp-saved-note');
  const sourceInputs = [...document.querySelectorAll('input[name="exp-source"]')];

  let rows = [];
  let lastKey = null;
  let shownSource = null;   // 'saved' | 'live': what the plot shows now
  let sample = '';          // e.g. "10 reps × 200 docs"
  let running = false;
  let savedMeta = { reps: 10, docs: 200 };
  const savedCache = new Map();

  for (const [key, e] of Object.entries(EXPERIMENTS)) {
    sel.append(new Option(`${key}: ${e.name ?? e.param}`, key));
  }

  const source = () => sourceInputs.find((i) => i.checked)?.value || 'saved';

  function describe() {
    const e = EXPERIMENTS[sel.value];
    if (!e) return;
    const vals = (e.values || []).map((v) => (typeof v === 'number' ? +v.toFixed(3) : v));
    desc.textContent = `Sweeps ${e.param} over ${vals.length} values (${vals[0]} … ${vals[vals.length - 1]}). `
      + `${reps.value} reps × ${vals.length} values × ${docs.value} docs = `
      + `${(Number(reps.value) * vals.length * Number(docs.value)).toLocaleString()} documents.`;
  }
  reps.addEventListener('input', describe);
  docs.addEventListener('input', describe);
  describe();

  function plot() {
    const metric = metricSel.value;
    const e = EXPERIMENTS[lastKey];
    if (!rows.length || !e) {
      lineChart(canvas, {
        series: [], yLabel: METRIC_LABELS[metric], xLabel: 'Swept value',
        empty: source() === 'saved' ? 'Loading saved results' : 'Choose an experiment and press Run',
      });
      title.textContent = 'No experiment shown yet';
      tableWrap.innerHTML = '';
      return;
    }
    const values = e.values || [...new Set(rows.map((r) => r.value))];
    const categorical = values.some((v) => typeof v !== 'number');
    const same = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-9 : String(a) === String(b));
    const sub = rows.filter((r) => r.metric === metric);
    const present = systems.filter((s) => sub.some((r) => r.system === s));
    const series = present.map((s) => ({
      key: s,
      points: values.map((v, i) => {
        const r = sub.find((x) => x.system === s && same(x.value, v));
        return r ? { x: categorical ? i : v, y: r.mean, lo: r.lo, hi: r.hi } : null;
      }).filter(Boolean),
    }));
    lineChart(canvas, {
      series, xLabel: e.param, yLabel: METRIC_LABELS[metric], yMin: 0, yMax: 1,
      xCategories: categorical ? values.map(String) : null, directLabels: true, large: true,
    });
    const src = shownSource === 'saved' ? 'saved' : 'live run';
    title.textContent = `${lastKey}: ${METRIC_LABELS[metric]} vs ${e.param} (${src}, ${sample}; mean, 95 % CI)`;

    // Accessible data table mirroring the plot.
    const head = `<tr><th scope="col">${e.param}</th>${present.map((s) => `<th scope="col" class="num">${systemStyle(s).label}</th>`).join('')}</tr>`;
    const body = values.map((v) => `<tr><th scope="row">${typeof v === 'number' ? +v.toFixed(3) : v}</th>${present.map((s) => {
      const r = sub.find((x) => x.system === s && same(x.value, v));
      return r ? `<td class="num">${fmtNum(r.mean)} <span class="muted">[${fmtNum(r.lo)}, ${fmtNum(r.hi)}]</span></td>` : '<td class="num muted">–</td>';
    }).join('')}</tr>`).join('');
    tableWrap.innerHTML = `<table class="data"><caption class="sr-only">${title.textContent}</caption><thead>${head}</thead><tbody>${body}</tbody></table>`;
  }
  metricSel.addEventListener('change', plot);

  async function showSaved() {
    const key = sel.value;
    status.textContent = `Loading results/${key}.csv…`;
    try {
      if (!savedCache.size) {
        const meta = await fetch('results/summary.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
        if (meta?.reps) savedMeta = { reps: meta.reps, docs: meta.docs };
      }
      if (!savedCache.has(key)) {
        const res = await fetch(`results/${key}.csv`);
        if (!res.ok) throw new Error(`results/${key}.csv is missing (HTTP ${res.status})`);
        savedCache.set(key, parseResultsCsv(await res.text()));
      }
      if (source() !== 'saved' || sel.value !== key) return; // the user moved on while loading
      rows = savedCache.get(key);
      lastKey = key;
      shownSource = 'saved';
      sample = `${savedMeta.reps} reps × ${savedMeta.docs} docs`;
      status.textContent = `Saved results for ${key}: ${rows.length} rows.`;
      csvBtn.disabled = !rows.length;
      plot();
    } catch (err) {
      console.error(err);
      rows = [];
      csvBtn.disabled = true;
      status.textContent = `Could not load the saved results: ${err.message}. Switch to Run live to compute them here.`;
      plot();
    }
  }

  function applySource() {
    const live = source() === 'live';
    liveOnly.hidden = !live;
    savedNote.hidden = live;
    runBtn.hidden = !live;
    if (!live) showSaved();
    else if (shownSource !== 'live') {
      rows = [];
      lastKey = null;
      csvBtn.disabled = true;
      status.textContent = '';
      plot();
    }
  }
  for (const i of sourceInputs) i.addEventListener('change', applySource);
  sel.addEventListener('change', () => { describe(); if (source() === 'saved') showSaved(); });

  runBtn.addEventListener('click', async () => {
    if (running) return;
    // A Run is always a live run: switch the source so the title cannot claim saved numbers.
    const liveInput = sourceInputs.find((i) => i.value === 'live');
    if (liveInput && !liveInput.checked) { liveInput.checked = true; applySource(); }
    running = true;
    runBtn.disabled = true;
    csvBtn.disabled = true;
    sel.disabled = true;
    for (const i of sourceInputs) i.disabled = true;
    const key = sel.value;
    prog.value = 0;
    prog.hidden = false;
    status.textContent = `Running ${key}…`;
    const t0 = performance.now();
    try {
      const result = await runExperiment(key, {
        reps: Number(reps.value),
        nDocuments: Number(docs.value),
        baseParams: getBaseParams(),
        onProgress: (a, b) => {
          const p = normalizeProgress(a, b);
          if (p.frac != null) prog.value = p.frac;
          status.textContent = `Running ${key}… ${p.frac != null ? Math.round(p.frac * 100) + ' %' : ''}${p.done != null && p.total ? ` (${p.done}/${p.total} runs)` : ''}`;
          // runExperiment awaits this promise: a macrotask lets the browser repaint between reps.
          return nextFrame();
        },
      });
      rows = Array.isArray(result) ? result : result?.rows || [];
      lastKey = key;
      shownSource = 'live';
      sample = `${Number(reps.value)} reps × ${Number(docs.value)} docs`;
      prog.value = 1;
      status.textContent = `${key} finished in ${((performance.now() - t0) / 1000).toFixed(1)} s, ${rows.length} result rows.`;
      csvBtn.disabled = !rows.length;
      plot();
    } catch (err) {
      console.error(err);
      status.textContent = `${key} failed: ${err.message}. Check the browser console; parameters were not changed.`;
    } finally {
      running = false;
      runBtn.disabled = false;
      sel.disabled = false;
      for (const i of sourceInputs) i.disabled = false;
      setTimeout(() => (prog.hidden = true), 800);
    }
  });

  csvBtn.addEventListener('click', () => {
    if (rows.length) downloadText(`inkspection-${lastKey}${shownSource === 'saved' ? '-saved' : ''}.csv`, toCsv(rows));
  });

  applySource();
  return { redraw: plot };
}
