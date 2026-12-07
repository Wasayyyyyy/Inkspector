// Small DOM / canvas helpers shared by UI modules.

export const $ = (sel, root = document) => root.querySelector(sel);

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of [].concat(children)) if (c != null) node.append(c);
  return node;
}

/** Yield to the event loop so the page can repaint and handle input. */
export function nextFrame() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Size a canvas to its CSS box at device-pixel resolution; returns {ctx, w, h} in CSS px. */
export function fitCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

export function downloadText(filename, text, mime = 'text/csv') {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function fmtNum(v, digits = 2) {
  if (v == null || Number.isNaN(v)) return '—';
  if (typeof v !== 'number') return String(v);
  return v.toFixed(digits);
}

export function fmtPct(v, digits = 0) {
  if (v == null || Number.isNaN(v)) return '—';
  return `${(v * 100).toFixed(digits)} %`;
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Decimal places implied by a slider step, so values display without float noise. */
export function stepDecimals(step) {
  if (!step || step >= 1) return 0;
  const s = String(step);
  const i = s.indexOf('.');
  return i < 0 ? 0 : s.length - i - 1;
}

/** Accepts onProgress callbacks in several shapes: (done, total) | ({done,total}) | (fraction). */
export function normalizeProgress(a, b) {
  if (typeof a === 'number' && typeof b === 'number' && b > 0) return { done: a, total: b, frac: a / b };
  if (typeof a === 'number' && b == null) return { done: null, total: null, frac: a > 1 ? null : a };
  if (a && typeof a === 'object') {
    const done = a.done ?? a.completed ?? a.i ?? a.rep ?? null;
    const total = a.total ?? a.n ?? null;
    const frac = a.fraction ?? a.frac ?? a.progress ?? (done != null && total ? done / total : null);
    return { done, total, frac, label: a.label ?? a.message ?? null };
  }
  return { done: null, total: null, frac: null };
}

/** Convert array of flat objects to CSV. */
export function toCsv(rows) {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}
