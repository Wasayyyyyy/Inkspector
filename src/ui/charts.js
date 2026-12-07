// Hand-drawn canvas charts (no libraries). All charts share the same frame, fonts and grid.
// Inspection Sheet world: values a tool produced (ticks, bar values) in JetBrains Mono, names in
// Mona Sans; type scales with the canvas so a projector can read it (12–14px small, 14–17px large).
import { fitCanvas, clamp } from './util.js';
import { systemStyle, drawMarker, INK, INK_MUTED, GRID, AXIS, FONT_UI, FONT_MONO } from './theme.js';

// Current chart's type sizes; set at the start of each exported chart (drawing is synchronous).
let T = { fs: 12 };
function setType(w, large) {
  const fs = large ? clamp(Math.round(w / 62), 14, 17) : clamp(Math.round(w / 46), 12, 14);
  T = {
    fs,
    label: `500 ${fs}px ${FONT_UI}`,
    value: `500 ${fs - 1}px ${FONT_MONO}`,
    strong: `650 ${fs}px ${FONT_UI}`,
    valueStrong: `700 ${fs - 1}px ${FONT_MONO}`,
  };
  return { top: 14, right: 16, bottom: Math.round(fs * 2.4 + 10), left: Math.round(fs * 3.4 + 8) };
}

function niceTicks(min, max, count = 5) {
  const span = max - min || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) || 10 * mag;
  const ticks = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-6; v += step) ticks.push(+v.toFixed(10));
  return ticks;
}

function fmtTick(v) {
  if (Math.abs(v) >= 100 || Number.isInteger(v)) return String(Math.round(v));
  return String(+v.toFixed(2));
}

function frame(ctx, w, h, { xLabel, yLabel, pad }) {
  const plot = { x: pad.left, y: pad.top, w: w - pad.left - pad.right, h: h - pad.top - pad.bottom };
  ctx.font = T.label;
  ctx.fillStyle = INK_MUTED;
  if (xLabel) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(xLabel, plot.x + plot.w / 2, h - 4);
  }
  if (yLabel) {
    ctx.save();
    ctx.translate(T.fs * 0.75, plot.y + plot.h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(yLabel, 0, 0);
    ctx.restore();
  }
  return plot;
}

function yAxis(ctx, plot, yMin, yMax, yFmt = fmtTick) {
  const ys = (v) => plot.y + plot.h - ((v - yMin) / (yMax - yMin || 1)) * plot.h;
  ctx.font = T.value;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const t of niceTicks(yMin, yMax, 4)) {
    const y = Math.round(ys(t)) + 0.5;
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plot.x, y);
    ctx.lineTo(plot.x + plot.w, y);
    ctx.stroke();
    ctx.fillStyle = INK_MUTED;
    ctx.fillText(yFmt(t), plot.x - 6, y);
  }
  ctx.strokeStyle = AXIS;
  ctx.beginPath();
  ctx.moveTo(plot.x + 0.5, plot.y);
  ctx.lineTo(plot.x + 0.5, plot.y + plot.h + 0.5);
  ctx.lineTo(plot.x + plot.w, plot.y + plot.h + 0.5);
  ctx.stroke();
  return ys;
}

// Empty state: the message sits on a white label so no gridline strikes through it.
function emptyMessage(ctx, w, h, msg) {
  ctx.font = T.strong;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(msg).width;
  const y = Math.round(h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(w / 2 - tw / 2 - 10, y - T.fs, tw + 20, T.fs * 2);
  ctx.fillStyle = INK_MUTED;
  ctx.fillText(msg, w / 2, y);
}

/**
 * Line chart, one series per system, optional CI band (lo/hi on each point).
 * opts: { series:[{key, points:[{x,y,lo?,hi?}]}], xLabel, yLabel, yMin, yMax,
 *         xCategories?: string[] (points use x = index), empty, markers, directLabels }
 */
export function lineChart(canvas, opts) {
  const { ctx, w, h } = fitCanvas(canvas);
  const base = setType(w, opts.large);
  const series = (opts.series || []).filter((s) => s.points && s.points.length);
  let right = base.right;
  if (opts.directLabels && series.length) {
    ctx.font = T.strong;
    right = 14 + Math.max(...series.map((s) => ctx.measureText(`${systemStyle(s.key).label} 0.00`).width));
  }
  const pad = { ...base, right };
  const plot = frame(ctx, w, h, { ...opts, pad });
  if (!series.length) {
    yAxis(ctx, plot, opts.yMin ?? 0, opts.yMax ?? 1);
    emptyMessage(ctx, w, h - 20, opts.empty || 'No data yet');
    return;
  }
  const cats = opts.xCategories;
  const allX = series.flatMap((s) => s.points.map((p) => p.x));
  let xMin = cats ? -0.5 : Math.min(...allX);
  let xMax = cats ? cats.length - 0.5 : Math.max(...allX);
  if (xMax === xMin) { xMin -= 0.5; xMax += 0.5; }
  let yMin = opts.yMin ?? 0;
  let yMax = opts.yMax ?? Math.max(1e-9, ...series.flatMap((s) => s.points.map((p) => p.hi ?? p.y)));
  const ys = yAxis(ctx, plot, yMin, yMax);
  const xs = (v) => plot.x + ((v - xMin) / (xMax - xMin)) * plot.w;

  // x ticks
  ctx.fillStyle = INK_MUTED;
  ctx.font = T.value;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const xt = cats ? cats.map((_, i) => i) : niceTicks(xMin, xMax, Math.max(3, Math.floor(plot.w / 70)));
  for (const t of xt) {
    const x = xs(t);
    ctx.strokeStyle = AXIS;
    ctx.beginPath();
    ctx.moveTo(x, plot.y + plot.h);
    ctx.lineTo(x, plot.y + plot.h + 4);
    ctx.stroke();
    ctx.fillText(cats ? cats[t] : fmtTick(t), x, plot.y + plot.h + 6);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.x, plot.y - 4, plot.w + 1, plot.h + 8);
  ctx.clip();
  // CI bands first, under all lines
  for (const s of series) {
    const pts = s.points.filter((p) => p.lo != null && p.hi != null);
    if (pts.length < 1) continue;
    const st = systemStyle(s.key);
    ctx.fillStyle = st.color;
    ctx.globalAlpha = s.key === 'inkspection' ? 0.16 : 0.1;
    ctx.beginPath();
    if (pts.length === 1 || cats) {
      for (const p of pts) ctx.rect(xs(p.x) - 6, ys(p.hi), 12, Math.max(1, ys(p.lo) - ys(p.hi)));
    } else {
      pts.forEach((p, i) => (i ? ctx.lineTo(xs(p.x), ys(p.hi)) : ctx.moveTo(xs(p.x), ys(p.hi))));
      for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(xs(pts[i].x), ys(pts[i].lo));
      ctx.closePath();
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Lines (inkspection last so it sits on top)
  const ordered = [...series].sort((a, b) => (a.key === 'inkspection') - (b.key === 'inkspection'));
  for (const s of ordered) {
    const st = systemStyle(s.key);
    ctx.strokeStyle = st.color;
    ctx.lineWidth = st.width;
    ctx.setLineDash(st.dash);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    s.points.forEach((p, i) => (i ? ctx.lineTo(xs(p.x), ys(p.y)) : ctx.moveTo(xs(p.x), ys(p.y))));
    ctx.stroke();
    ctx.setLineDash([]);
    if (opts.markers !== false && s.points.length <= 30) {
      ctx.fillStyle = st.color;
      for (const p of s.points) drawMarker(ctx, st.marker, xs(p.x), ys(p.y), 3.6);
    }
  }
  ctx.restore();

  // No-skill reference (RESULTS.md §1): what "flag everything" scores. Hairline ink dash + mono label.
  if (opts.reference && Number.isFinite(opts.reference.y)) {
    const y = Math.round(ys(opts.reference.y)) + 0.5;
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(plot.x, y);
    ctx.lineTo(plot.x + plot.w, y);
    ctx.stroke();
    ctx.restore();
    const label = opts.reference.label || `no skill ${opts.reference.y.toFixed(2)}`;
    ctx.font = T.value;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(plot.x + 3, y - T.fs - 5, tw + 8, T.fs + 3);
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, plot.x + 7, y - 3);
  }

  // Direct labels at the right end, nudged apart so they never overlap.
  if (opts.directLabels) {
    const labels = series.map((s) => {
      const last = s.points[s.points.length - 1];
      return { key: s.key, y: ys(last.y), value: last.y };
    }).sort((a, b) => a.y - b.y);
    const gap = Math.round(T.fs * 1.25);
    for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < gap) labels[i].y = labels[i - 1].y + gap;
    const over = labels.length ? labels[labels.length - 1].y - (plot.y + plot.h) : 0;
    if (over > 0) labels.forEach((l) => (l.y -= over));
    ctx.font = T.strong;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const l of labels) {
      const st = systemStyle(l.key);
      ctx.fillStyle = st.text || st.color;
      ctx.fillText(`${st.label} ${l.value.toFixed(2)}`, plot.x + plot.w + 8, l.y);
    }
  }
}

/** Vertical bars, one per system, value printed above each bar. */
export function barChart(canvas, opts) {
  const { ctx, w, h } = fitCanvas(canvas);
  const bars = opts.bars || [];
  const base = setType(w, opts.large);
  const pad = { ...base, top: Math.round(T.fs * 1.9), bottom: base.bottom + 6 };
  const plot = frame(ctx, w, h, { ...opts, pad });
  const yMax = opts.yMax ?? 1;
  const ys = yAxis(ctx, plot, 0, yMax, opts.yFmt);
  if (!bars.length || bars.every((b) => b.value == null)) {
    emptyMessage(ctx, w, h - 20, opts.empty || 'No data yet');
    return;
  }
  const slot = plot.w / bars.length;
  const bw = Math.min(54, slot * 0.62);
  bars.forEach((b, i) => {
    const st = systemStyle(b.key);
    const cx = plot.x + slot * (i + 0.5);
    const v = b.value ?? 0;
    const top = ys(Math.min(v, yMax));
    ctx.fillStyle = st.color;
    ctx.fillRect(cx - bw / 2, top, bw, plot.y + plot.h - top);
    ctx.fillStyle = INK;
    ctx.font = T.valueStrong;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(opts.valueFmt ? opts.valueFmt(v) : v.toFixed(2), cx, top - 3);
    ctx.fillStyle = INK_MUTED;
    ctx.font = T.label;
    ctx.textBaseline = 'top';
    ctx.fillText(st.label, cx, plot.y + plot.h + 6, slot - 4);
  });
}

/**
 * Overlaid histogram of two groups on [0,1].
 * opts: { groups:[{label, values, color, filled}], bins, xLabel, yLabel, markers:[{x,label}] }
 */
export function histogram(canvas, opts) {
  const { ctx, w, h } = fitCanvas(canvas);
  const bins = opts.bins || 20;
  const groups = opts.groups || [];
  const plot = frame(ctx, w, h, { ...opts, pad: setType(w, opts.large) });
  const counts = groups.map((g) => {
    const c = new Array(bins).fill(0);
    for (const v of g.values) c[Math.min(bins - 1, Math.max(0, Math.floor(v * bins)))]++;
    return c;
  });
  const maxC = Math.max(1, ...counts.flat());
  const ys = yAxis(ctx, plot, 0, Math.max(4, maxC));
  const xs = (v) => plot.x + v * plot.w;
  ctx.fillStyle = INK_MUTED;
  ctx.font = T.value;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const t of [0, 0.25, 0.5, 0.75, 1]) ctx.fillText(String(t), xs(t), plot.y + plot.h + 6);
  if (!groups.some((g) => g.values.length)) {
    emptyMessage(ctx, w, h - 20, opts.empty || 'No data yet');
    return;
  }
  const bw = plot.w / bins;
  groups.forEach((g, gi) => {
    counts[gi].forEach((c, i) => {
      if (!c) return;
      const x = plot.x + i * bw;
      const top = ys(c);
      if (g.filled) {
        ctx.fillStyle = g.color;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(x + 1, top, bw - 2, plot.y + plot.h - top);
        ctx.globalAlpha = 1;
      } else {
        ctx.strokeStyle = g.color;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 2]);
        ctx.strokeRect(x + 2, top + 1, bw - 4, plot.y + plot.h - top - 1);
        ctx.setLineDash([]);
      }
    });
  });
  (opts.markers || []).forEach((m, mi) => {
    if (m.x == null) return;
    const x = Math.round(xs(m.x)) + 0.5;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x, plot.y);
    ctx.lineTo(x, plot.y + plot.h);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = INK;
    ctx.font = T.valueStrong;
    ctx.textAlign = m.x > 0.75 ? 'right' : 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(m.label, x + (m.x > 0.75 ? -4 : 4), plot.y + 2 + mi * Math.round(T.fs * 1.3));
  });
}
