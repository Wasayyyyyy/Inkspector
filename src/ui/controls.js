// Builds labelled parameter controls from PARAM_META (SPEC §3).
import { el, stepDecimals } from './util.js';

const GROUP_LABELS = {
  run: 'Run', world: 'Document & forgery', forgery: 'Forgery', signals: 'Signals',
  agents: 'Agents', vision: 'Vision agents', ocr: 'OCR agents', logic: 'Logic agents',
  fusion: 'Adjudicator fusion', adjudicator: 'Adjudicator', calibration: 'Calibration', ui: 'Display',
};

function groupTitle(g) {
  if (!g) return 'Other';
  return GROUP_LABELS[g] || g.charAt(0).toUpperCase() + g.slice(1);
}

function metaType(m) {
  if (m.type) return m.type;
  if (m.options) return 'choice';
  return 'range';
}

/**
 * Create one control for a PARAM_META entry.
 * @returns {{ node: HTMLElement, set(value): void }}
 */
export function createControl(meta, value, onChange) {
  const id = `param-${meta.key}`;
  const helpId = meta.help ? `${id}-help` : null;
  const label = meta.label || meta.key;
  const type = metaType(meta);

  if (type === 'bool') {
    const input = el('input', { type: 'checkbox', id, 'aria-describedby': helpId });
    input.checked = !!value;
    input.addEventListener('change', () => onChange(meta.key, input.checked));
    const node = el('div', { class: 'ctl ctl-bool' }, [
      el('label', { for: id, class: 'switch' }, [input, el('span', { class: 'switch-track', 'aria-hidden': 'true' }), el('span', { text: label })]),
      helpId && el('p', { class: 'ctl-help', id: helpId, text: meta.help }),
    ]);
    return { node, set: (v) => (input.checked = !!v) };
  }

  if (type === 'choice') {
    const select = el('select', { id, 'aria-describedby': helpId });
    for (const o of meta.options || []) {
      const val = typeof o === 'object' ? o.value : o;
      const text = typeof o === 'object' ? o.label : o;
      select.append(el('option', { value: val, text }));
    }
    select.value = value;
    select.addEventListener('change', () => onChange(meta.key, select.value));
    const node = el('div', { class: 'ctl ctl-choice' }, [
      el('label', { for: id, text: label }),
      select,
      helpId && el('p', { class: 'ctl-help', id: helpId, text: meta.help }),
    ]);
    return { node, set: (v) => (select.value = v) };
  }

  // numeric: slider + live value readout
  const isInt = (meta.step ?? 1) >= 1 && Number.isInteger(meta.min ?? 0);
  const step = meta.step ?? (isInt ? 1 : 0.01);
  const dec = stepDecimals(step);
  const hasRange = meta.min != null && meta.max != null;
  const input = el('input', {
    type: hasRange ? 'range' : 'number', id,
    min: meta.min, max: meta.max, step, 'aria-describedby': helpId,
  });
  input.value = value;
  const out = el('output', { for: id, class: 'ctl-value' });
  const show = (v) => (out.textContent = Number(v).toFixed(dec));
  show(value);
  input.addEventListener('input', () => {
    const v = Number(input.value);
    show(v);
    if (Number.isFinite(v)) onChange(meta.key, v);
  });
  const node = el('div', { class: `ctl ${hasRange ? 'ctl-range' : 'ctl-number'}` }, [
    el('div', { class: 'ctl-head' }, [el('label', { for: id, text: label }), out]),
    input,
    helpId && el('p', { class: 'ctl-help', id: helpId, text: meta.help }),
  ]);
  return { node, set: (v) => { input.value = v; show(v); } };
}

/**
 * Render grouped controls into `root`. Keys in `skip` are not rendered here.
 * Returns a map key → control so callers can push values back (e.g. after a demo reseed).
 */
export function buildParamPanel(root, paramMeta, params, onChange, { skip = [] } = {}) {
  root.innerHTML = '';
  const controls = new Map();
  const groups = new Map();
  for (const m of paramMeta) {
    if (skip.includes(m.key)) continue;
    const g = m.group || 'other';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(m);
  }
  let first = true;
  for (const [g, metas] of groups) {
    const body = el('div', { class: 'group-body' });
    for (const m of metas) {
      const c = createControl(m, params[m.key], onChange);
      controls.set(m.key, c);
      body.append(c.node);
    }
    const details = el('details', { class: 'param-group', open: first || metas.length <= 4 }, [
      el('summary', {}, [el('span', { text: groupTitle(g) }), el('span', { class: 'count', text: String(metas.length) })]),
      body,
    ]);
    first = false;
    root.append(details);
  }
  return controls;
}
