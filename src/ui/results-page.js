// Results page: one chart per experiment, drawn from the committed results/E*.csv (the numbers in
// docs/RESULTS.md) with the app's own chart code and system colours. PR-AUC only, with the
// "guessing" line; the other metrics live in each section's technical detail.
import { mountGuides, revealRows } from './page.js';
import { lineChart } from './charts.js';
import { SYSTEM_ORDER } from './theme.js';

const X_LABEL = {
  E1: 'Pixel-trace strength (0 = no trace)',
  E2: 'Share of forgers who also fix the maths',
  E3: 'OCR misread rate',
  E4: 'Stamps and folds (per word)',
  E5: 'Which part is switched off',
  E6: 'Share of agents that fail',
};
const E5_NAMES = { full: 'Nothing', 'no-pix': 'Pixels', 'no-typo': 'Font', 'no-sem': 'Maths', 'no-corroboration': 'Agreement bonus' };
const GUESS = 0.165; // PR-AUC of a detector with no skill at the dataset's 16.5 % forgery rate (RESULTS.md §1)

function parse(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const cols = head.split(',');
  return lines.filter(Boolean).map((l) => {
    const c = l.split(',');
    const r = Object.fromEntries(cols.map((k, i) => [k, c[i]]));
    const n = Number(r.value);
    return { ...r, value: r.value !== '' && Number.isFinite(n) ? n : r.value, mean: +r.mean, lo: +r.lo, hi: +r.hi };
  });
}

const charts = [];

async function load(canvas) {
  const key = canvas.dataset.exp;
  try {
    const res = await fetch(`results/${key}.csv`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = parse(await res.text()).filter((r) => r.metric === 'prAuc');
    const values = [...new Set(rows.map((r) => r.value))];
    const cats = values.some((v) => typeof v !== 'number');
    const series = SYSTEM_ORDER.filter((s) => rows.some((r) => r.system === s)).map((s) => ({
      key: s,
      points: values.map((v, i) => {
        const r = rows.find((x) => x.system === s && x.value === v);
        return r ? { x: cats ? i : v, y: r.mean, lo: r.lo, hi: r.hi } : null;
      }).filter(Boolean),
    }));
    const draw = () => lineChart(canvas, {
      series, yMin: 0, yMax: 1, large: true, directLabels: true,
      xLabel: X_LABEL[key], yLabel: 'How well it ranks fakes',
      xCategories: cats ? values.map((v) => E5_NAMES[v] ?? v) : null,
      reference: { y: GUESS, label: 'guessing 0.17' },
    });
    charts.push(draw);
    draw();
  } catch (err) {
    lineChart(canvas, { series: [], yMin: 0, yMax: 1, empty: `Could not load results/${key}.csv (${err.message})` });
  }
}

mountGuides();
revealRows();
// Draw the charts once the page has arrived: drawing them during the cross-page view transition
// makes Chrome abort it. pagereveal may already have fired when this module runs, hence the fallback.
let started = false;
const start = () => { if (started) return; started = true; document.querySelectorAll('canvas[data-exp]').forEach(load); };
addEventListener('pagereveal', (e) => { if (e.viewTransition) e.viewTransition.finished.finally(start); else start(); }, { once: true });
setTimeout(start, 600);
let t;
window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => charts.forEach((d) => d()), 120); });
document.fonts?.ready.then(() => charts.forEach((d) => d()));
