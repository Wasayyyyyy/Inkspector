// Shared visual vocabulary of the Inspection Sheet world (DESIGN.md). One fixed colour + dash +
// marker per system, used by every plot, legend and table; one colour + shape per evidence modality.
// Re-derived for the cream / carbon / tangerine world: no data colour sits close to the tangerine
// fault mark (checked in OKLab under protan-, deutan- and tritanopia, Machado 2009), and the dash
// pattern, marker and shape still tell every series apart without colour.

export const SYSTEM_ORDER = ['classic-ela', 'vision-only', 'rules-only', 'naive-fusion', 'inkspection'];

// Inkspection wears the fixed carbon colour: the system under study is the solid, heaviest ink line
// every baseline is read against. Vision-only and rules-only wear the colour of the one modality
// they use; classic ELA is graphite; naive fusion is a pale violet, the unfixed cousin of fusion.
export const SYSTEM_STYLE = {
  'classic-ela':  { label: 'Classic ELA',  color: '#8f897c', text: '#6b665c', dash: [2, 3],       marker: 'diamond',  width: 2 },
  'vision-only':  { label: 'Vision only',  color: '#1a63b8', text: '#1a5aa6', dash: [7, 4],       marker: 'triangle', width: 2 },
  'rules-only':   { label: 'Rules only',   color: '#00705a', text: '#00664f', dash: [10, 3, 2, 3], marker: 'square',   width: 2 },
  'naive-fusion': { label: 'Naive fusion', color: '#a88bd0', text: '#7656a6', dash: [4, 4],       marker: 'cross',    width: 2.25 },
  'inkspection':  { label: 'Inkspection',  color: '#25223d', text: '#25223d', dash: [],           marker: 'circle',   width: 3.5 },
};

export function systemStyle(key) {
  return SYSTEM_STYLE[key] || { label: key, color: '#5c586b', text: '#5c586b', dash: [], marker: 'circle', width: 2 };
}

// Evidence modalities on the receipt view (shape + colour; hollow = likely OCR misread).
export const MODALITY_STYLE = {
  vision:     { label: 'Vision (pixel)', color: '#1a63b8', shape: 'circle' },
  typography: { label: 'Typography',     color: '#c2489a', shape: 'square' },
  semantic:   { label: 'Semantic rule',  color: '#00705a', shape: 'triangle' },
};

// Vision checks: a letter is drawn inside each scanner chip.
export const VISION_CHECKS = {
  'ela':       { letter: 'E', label: 'Error-level analysis' },
  'noise':     { letter: 'N', label: 'Noise residual' },
  'jpeg-grid': { letter: 'G', label: 'JPEG grid' },
  'copy-move': { letter: 'C', label: 'Copy-move' },
  'whiteout':  { letter: 'W', label: 'Whiteout' },
};

// Tiers are status words: a wash (fill) with its ink, plus an icon and the word.
// High risk is the fault colour itself; Review is butter (waiting for a person); Clear is mint.
// fill/ink mirror --fault/--ink, --butter/--amber-ink, --mint/--green-ink in css/site.css.
export const TIER_STYLE = {
  'High risk': { fill: '#f46a0c', ink: '#1b1930', color: '#a6410e', icon: 'alert',  label: 'HIGH RISK' },
  'Review':    { fill: '#fff0b8', ink: '#7d4600', color: '#7d4600', icon: 'review', label: 'REVIEW' },
  'Clear':     { fill: '#ddede4', ink: '#1c6b43', color: '#1c6b43', icon: 'check',  label: 'CLEAR' },
};

export function tierStyle(tier) {
  if (!tier) return null;
  const k = Object.keys(TIER_STYLE).find((t) => t.toLowerCase() === String(tier).toLowerCase());
  return k ? TIER_STYLE[k] : { fill: '#efe6d6', ink: INK, color: INK, icon: 'review', label: String(tier).toUpperCase() };
}

export const PHASE_NAMES = {
  0: 'Not started',
  1: 'Orchestrator',
  2: 'Vision + OCR agents',
  3: 'Logic agents',
  4: 'Adjudicator',
  5: 'Document done',
};

// ── Canvas tokens ────────────────────────────────────────────────────────────────────
// Canvas cannot read CSS custom properties cheaply, so the colours canvas code draws with live
// here. Values marked "mirrors --x" must stay equal to that token in css/site.css.
export const INK = '#1b1930';        // mirrors --ink
export const INK_MUTED = '#5c586b';  // mirrors --muted (graphite)
export const ON_STRONG = '#ffffff';  // mirrors --on-fixed: text/strokes on a saturated fill
export const FIXED = '#25223d';      // mirrors --fixed: carbon, the running state
export const FAULT = '#f46a0c';      // mirrors --fault: tangerine marks (flag boxes, deltas, truth)
export const FAULT_INK = '#a6410e';  // mirrors --fault-ink: tangerine as text
export const DANGER = FAULT_INK;     // ground-truth "FORGED" label
export const RULE = '#d8d0c2';       // mirrors --rule
export const GRID = '#ebe4d8';       // mirrors --grid: chart gridlines
export const AXIS = '#8f8778';       // chart axes (3.5:1 on white); outline of idle receipt badges
export const FONT_UI = '"Mona Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_MONO = '"JetBrains Mono", ui-monospace, "Cascadia Mono", Consolas, monospace';

/** `rgba()` string from an [r, g, b] triple, for tokens drawn at varying opacity. */
export const rgba = ([r, g, b], a) => `rgba(${r}, ${g}, ${b}, ${a})`;

// Receipt world: thermal paper on the drawing well, its ink, and the overlays drawn on it.
// Flat: the paper is outlined with a hairline, never shadowed.
export const RECEIPT = {
  paper: '#fffdf8',                    // paper face; also the fill of hollow (misread) markers
  paperEdge: 'rgba(27, 25, 48, 0.45)', // hairline outline of the paper (mirrors --hairline)
  measure: 'rgba(27, 25, 48, 0.4)',    // hairline box round a word that carries evidence
  thermalInk: '#2a2833',               // printed words
  suspicionRgb: [244, 106, 12],        // "suspicion" heatmap: tangerine wash, alpha = 0.05 + 0.35·p
  patchRgb: [26, 99, 184],             // pixel-patch heatmaps (ELA, noise, grid): vision blue
  whiteout: 'rgba(255,255,255,0.9)',
  scanRgb: [37, 34, 61],               // the vision sweep band: carbon, the running state
  highlight: '#fff0b8',                // word selected from the audit report: butter (mirrors --butter)
  failedFill: '#efe6d6',               // a failed agent: sand ground (mirrors --sand)
  failedStroke: '#5c586b',             // graphite
  offFill: '#efe6d6',                  // a failed logic-agent badge
};

// Score histogram: clean documents (dashed outline). Forged uses the Inkspection colour.
export const CLEAN_KEY = '#6b6680';

/**
 * Publish the data colours as CSS custom properties on :root, so HTML legends, chips and keys
 * read the same values the canvases draw with (one source of truth: this file).
 * --sys-<key>, --sys-<key>-text, --mod-<modality>, --paper, --paper-edge, --key-clean.
 */
export function applyThemeVars(root = globalThis.document?.documentElement) {
  if (!root) return;
  const set = (k, v) => root.style.setProperty(k, v);
  for (const [key, s] of Object.entries(SYSTEM_STYLE)) {
    set(`--sys-${key}`, s.color);
    set(`--sys-${key}-text`, s.text);
  }
  for (const [key, s] of Object.entries(MODALITY_STYLE)) set(`--mod-${key}`, s.color);
  set('--paper', RECEIPT.paper);
  set('--paper-edge', RECEIPT.paperEdge);
  set('--key-clean', CLEAN_KEY);
}

/** Draw a marker shape centred at (x, y) with half-size r. Caller sets fill/stroke styles. */
export function drawMarker(ctx, shape, x, y, r, { fill = true, stroke = false } = {}) {
  ctx.beginPath();
  switch (shape) {
    case 'square':
      ctx.rect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76);
      break;
    case 'triangle':
      ctx.moveTo(x, y - r * 1.1);
      ctx.lineTo(x + r * 1.05, y + r * 0.8);
      ctx.lineTo(x - r * 1.05, y + r * 0.8);
      ctx.closePath();
      break;
    case 'diamond':
      ctx.moveTo(x, y - r * 1.15);
      ctx.lineTo(x + r * 1.0, y);
      ctx.lineTo(x, y + r * 1.15);
      ctx.lineTo(x - r * 1.0, y);
      ctx.closePath();
      break;
    case 'cross': {
      const a = r * 0.95;
      ctx.moveTo(x - a, y - a); ctx.lineTo(x + a, y + a);
      ctx.moveTo(x + a, y - a); ctx.lineTo(x - a, y + a);
      ctx.save();
      ctx.lineWidth = Math.max(2, r * 0.55);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.stroke();
      ctx.restore();
      return;
    }
    default:
      ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

/** Small inline SVG swatch for HTML legends: line with the system dash + its marker. */
export function legendSwatchSvg(key) {
  const s = systemStyle(key);
  const dash = s.dash.length ? `stroke-dasharray="${s.dash.join(' ')}"` : '';
  const m = markerSvg(s.marker, 17, 7, 4.2, s.color);
  return `<svg class="swatch" width="34" height="14" viewBox="0 0 34 14" aria-hidden="true">
    <line x1="1" y1="7" x2="33" y2="7" stroke="${s.color}" stroke-width="${Math.min(3, s.width)}" ${dash}/>${m}</svg>`;
}

export function markerSvg(shape, x, y, r, color) {
  switch (shape) {
    case 'square': return `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" fill="${color}"/>`;
    case 'triangle': return `<polygon points="${x},${y - r * 1.15} ${x + r * 1.1},${y + r * 0.85} ${x - r * 1.1},${y + r * 0.85}" fill="${color}"/>`;
    case 'diamond': return `<polygon points="${x},${y - r * 1.2} ${x + r},${y} ${x},${y + r * 1.2} ${x - r},${y}" fill="${color}"/>`;
    case 'cross': return `<path d="M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}" stroke="${color}" stroke-width="2.2"/>`;
    default: return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
  }
}

/** The revision delta: a tangerine triangle carrying a finding's number (mirrors .delta in CSS). */
export function deltaSvg(n, w = 24) {
  const h = Math.round(w * 25 / 28);
  return `<svg class="delta" width="${w}" height="${h}" viewBox="0 0 28 25" aria-hidden="true">`
    + `<polygon points="14,1 27,24 1,24"/><text x="14" y="21.5" font-size="11">${n}</text></svg>`;
}

/** Drawn status icons for tier words (16px, currentColor). */
export function tierIconSvg(kind) {
  const p = {
    alert: '<path d="M8 2.2l6.3 11H1.7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 6.4v3.3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="8" cy="11.6" r="0.95" fill="currentColor"/>',
    review: '<circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M10.4 10.4l3.6 3.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    check: '<path d="M2.8 8.4l3.4 3.3 7-7.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    pending: '<circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.6V8l2.4 1.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  }[kind] || '';
  return `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">${p}</svg>`;
}
