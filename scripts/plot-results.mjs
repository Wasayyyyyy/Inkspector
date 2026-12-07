// Dependency-free SVG plots of the experiment results.
// Usage: node scripts/plot-results.mjs [E1 E2 ...]   (default: every results/E*.csv present)
// Reads results/<E>.csv (experiment,param,value,system,metric,mean,lo,hi) and writes
// results/figures/<E>.svg: one panel per metric (F1, PR-AUC, review workload), metric vs. the
// swept value, one line per system with its 95 % CI band. System colours, dashes and markers
// mirror src/ui/theme.js (SYSTEM_STYLE) so the figures match the app.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const STYLE = {
  'classic-ela': { label: 'Classic ELA', color: '#7d7d7d', dash: '2 3', marker: 'diamond', width: 2 },
  'vision-only': { label: 'Vision only', color: '#d18a00', dash: '7 4', marker: 'triangle', width: 2 },
  'rules-only': { label: 'Rules only', color: '#0072b2', dash: '10 3 2 3', marker: 'square', width: 2 },
  'naive-fusion': { label: 'Naive fusion', color: '#c4609c', dash: '4 4', marker: 'cross', width: 2 },
  inkspection: { label: 'Inkspection', color: '#008f68', dash: '', marker: 'circle', width: 3.25 },
};
const SYSTEM_ORDER = Object.keys(STYLE);
const PANELS = [
  { metric: 'f1', title: 'F1 (at 95 % target recall)' },
  { metric: 'prAuc', title: 'PR-AUC (threshold-free)' },
  { metric: 'workload', title: 'Review workload (share flagged)' },
];
const PARAM_LABEL = {
  pixelTraceStrength: 'pixel-trace strength',
  consistentEditRate: 'consistent-edit rate',
  ocrErrorRate: 'OCR error rate',
  artifactRate: 'artifact rate',
  ablation: 'ablation variant',
  agentFailureRate: 'agent failure rate',
};
const TITLES = {
  E1: 'E1 · Weak pixel traces', E2: 'E2 · Consistent forger', E3: 'E3 · OCR noise',
  'E3-NOGUARD': 'E3 (diagnostic) · OCR noise with the misread guard off (misreadWeight = 1)',
  E4: 'E4 · Harmless artifacts', E5: 'E5 · Ablation of Inkspection components', E6: 'E6 · Agent failure',
};
const TICK_LABEL = { 'no-corroboration': 'no-corrob.' };
const INK = '#1d2430';
const MUTED = '#5a6372';
const GRID = '#e3e6ea';

const root = fileURLToPath(new URL('../', import.meta.url));
const resultsDir = join(root, 'results');
const figDir = join(resultsDir, 'figures');

function parseCsv(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const keys = head.split(',');
  return lines.map((l) => {
    const cells = l.split(',');
    const r = Object.fromEntries(keys.map((k, i) => [k, cells[i]]));
    for (const k of ['mean', 'lo', 'hi']) r[k] = Number(r[k]);
    return r;
  });
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const f = (n) => +n.toFixed(2);

function marker(shape, x, y, r, color) {
  switch (shape) {
    case 'square': return `<rect x="${f(x - r)}" y="${f(y - r)}" width="${f(2 * r)}" height="${f(2 * r)}" fill="${color}"/>`;
    case 'triangle': return `<polygon points="${f(x)},${f(y - r * 1.15)} ${f(x + r * 1.1)},${f(y + r * 0.85)} ${f(x - r * 1.1)},${f(y + r * 0.85)}" fill="${color}"/>`;
    case 'diamond': return `<polygon points="${f(x)},${f(y - r * 1.2)} ${f(x + r)},${f(y)} ${f(x)},${f(y + r * 1.2)} ${f(x - r)},${f(y)}" fill="${color}"/>`;
    case 'cross': return `<path d="M${f(x - r)} ${f(y - r)}L${f(x + r)} ${f(y + r)}M${f(x + r)} ${f(y - r)}L${f(x - r)} ${f(y + r)}" stroke="${color}" stroke-width="2.2"/>`;
    default: return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${color}"/>`;
  }
}

function panel(rows, { metric, title }, values, categorical, ox, oy, w, h, paramLabel) {
  const m = { l: 46, r: 12, t: 26, b: 40 };
  const pw = w - m.l - m.r;
  const ph = h - m.t - m.b;
  const xs = categorical ? values.map((_, i) => i) : values.map(Number);
  const xmin = Math.min(...xs);
  const xmax = Math.max(...xs);
  const pad = categorical ? 0.5 : 0;
  const X = (i) => ox + m.l + ((xs[i] - xmin + pad) / (xmax - xmin + 2 * pad || 1)) * pw;
  const Y = (v) => oy + m.t + (1 - Math.max(0, Math.min(1, v))) * ph;
  const out = [];
  out.push(`<text x="${ox + m.l}" y="${oy + 16}" font-size="13" font-weight="600" fill="${INK}">${esc(title)}</text>`);
  for (let t = 0; t <= 1.0001; t += 0.2) {
    const y = f(Y(t));
    out.push(`<line x1="${ox + m.l}" y1="${y}" x2="${ox + m.l + pw}" y2="${y}" stroke="${GRID}"/>`);
    out.push(`<text x="${ox + m.l - 6}" y="${y + 4}" font-size="11" text-anchor="end" fill="${MUTED}">${t.toFixed(1)}</text>`);
  }
  values.forEach((v, i) => {
    const show = categorical || values.length <= 6 || i % 2 === 0;
    if (!show) return;
    out.push(`<text x="${f(X(i))}" y="${oy + m.t + ph + 15}" font-size="11" text-anchor="middle" fill="${MUTED}">${esc(TICK_LABEL[v] ?? v)}</text>`);
  });
  out.push(`<text x="${ox + m.l + pw / 2}" y="${oy + h - 6}" font-size="11" text-anchor="middle" fill="${MUTED}">${esc(paramLabel)}</text>`);
  out.push(`<line x1="${ox + m.l}" y1="${oy + m.t + ph}" x2="${ox + m.l + pw}" y2="${oy + m.t + ph}" stroke="${MUTED}"/>`);

  for (const sys of SYSTEM_ORDER) {
    const s = STYLE[sys];
    const pts = values.map((v) => rows.find((r) => r.system === sys && r.metric === metric && r.value === String(v)));
    if (pts.some((p) => !p)) continue;
    if (!categorical) {
      const upper = pts.map((p, i) => `${f(X(i))},${f(Y(p.hi))}`);
      const lower = pts.map((p, i) => `${f(X(i))},${f(Y(p.lo))}`).reverse();
      out.push(`<polygon points="${[...upper, ...lower].join(' ')}" fill="${s.color}" fill-opacity="0.13" stroke="none"/>`);
      const d = pts.map((p, i) => `${i ? 'L' : 'M'}${f(X(i))} ${f(Y(p.mean))}`).join('');
      out.push(`<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''}/>`);
      pts.forEach((p, i) => out.push(marker(s.marker, X(i), Y(p.mean), 3, s.color)));
    } else {
      // Categorical x (E5): points with CI whiskers, systems offset horizontally.
      const k = SYSTEM_ORDER.indexOf(sys);
      const dx = (k - 2) * Math.min(9, pw / values.length / 7);
      pts.forEach((p, i) => {
        const x = X(i) + dx;
        out.push(`<line x1="${f(x)}" y1="${f(Y(p.lo))}" x2="${f(x)}" y2="${f(Y(p.hi))}" stroke="${s.color}" stroke-width="1.6"/>`);
        out.push(marker(s.marker, x, Y(p.mean), 3.6, s.color));
      });
    }
  }
  return out.join('\n');
}

function legend(x, y) {
  const out = [];
  let cx = x;
  for (const sys of SYSTEM_ORDER) {
    const s = STYLE[sys];
    out.push(`<line x1="${cx}" y1="${y}" x2="${cx + 30}" y2="${y}" stroke="${s.color}" stroke-width="${Math.min(3, s.width)}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''}/>`);
    out.push(marker(s.marker, cx + 15, y, 3.6, s.color));
    out.push(`<text x="${cx + 36}" y="${y + 4}" font-size="12" fill="${INK}">${s.label}</text>`);
    cx += 44 + s.label.length * 7;
  }
  out.push(`<text x="${cx + 6}" y="${y + 4}" font-size="11" fill="${MUTED}">bands / whiskers = 95 % CI over reps</text>`);
  return out.join('\n');
}

function figure(key, rows, meta) {
  const param = rows[0].param;
  const values = [...new Set(rows.map((r) => r.value))];
  const categorical = param === 'ablation';
  const W = 1080;
  const PH = 300;
  const PW = W / PANELS.length;
  const H = 52 + PH + 44;
  const body = PANELS.map((p, i) => panel(rows, p, values, categorical, i * PW, 44, PW, PH, PARAM_LABEL[param] ?? param));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Helvetica, Arial, sans-serif">
<rect width="100%" height="100%" fill="#ffffff"/>
<text x="12" y="24" font-size="16" font-weight="700" fill="${INK}">${esc(TITLES[key] ?? key)}</text>
<text x="${W - 12}" y="24" font-size="11" text-anchor="end" fill="${MUTED}">${esc(meta)}</text>
${body.join('\n')}
${legend(46, H - 16)}
</svg>
`;
}

let keys = process.argv.slice(2).map((k) => k.toUpperCase());
if (keys.length === 0) keys = (await readdir(resultsDir)).filter((n) => /^E\d+\.csv$/.test(n)).map((n) => n.slice(0, -4)).sort();
let meta = '';
try {
  const sum = JSON.parse(await readFile(join(resultsDir, 'summary.json'), 'utf8'));
  meta = `${sum.reps} reps × ${sum.docs} test docs per point`;
} catch { /* summary optional */ }
await mkdir(figDir, { recursive: true });
for (const key of keys) {
  const rows = parseCsv(await readFile(join(resultsDir, `${key}.csv`), 'utf8'));
  await writeFile(join(figDir, `${key}.svg`), figure(key, rows, meta));
  console.log(`results/figures/${key}.svg`);
}
