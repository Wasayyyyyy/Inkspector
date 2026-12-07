// Receipt generation, forgery injection and synthetic forensic-signal generation (SPEC §4–§5).
// Amounts are integer cents everywhere; `text` is only for display.

/** World size in patches. */
export const WORLD = Object.freeze({ width: 40, height: 50 });

export const TAX_RATE = 0.08;
export const AMOUNT_KINDS = Object.freeze(['item-price', 'subtotal', 'tax', 'total', 'cash', 'change']);
/** Words whose *value* can be forged and is checked by typography. */
export const VALUE_KINDS = Object.freeze([...AMOUNT_KINDS, 'date', 'vendor']);
export const TYPO_FEATURES = Object.freeze(['charHeight', 'strokeWidth', 'inkDarkness', 'baselineOffset']);

const AMOUNT_SET = new Set(AMOUNT_KINDS);
const VALUE_SET = new Set(VALUE_KINDS);

// Pakistani shop and item names. Each has exactly the length of the name it replaced, so word
// widths, the RNG stream and every result stay identical (checked against results/E*.csv).
const VENDORS = [
  'AL-NOOR SUPERSTORE', 'RIZQ MART', 'KARACHI CAFE', 'SHIFA PHARMACY', 'DERA TIKKA HOUSE',
  'URDU BAZAR BOOKS', 'KHAN BAKERS', 'MADNI MART', 'HAFEEZ TECH', 'GULBERG HARDWARE',
  'ANARKALI MART', 'TANDOOR GHAR',
];
const ITEMS = [
  'SAMOSA', 'DAL', 'NIMKO', 'BISCUITS', 'MILK 1L', 'CHINI', 'ANDE 12', 'KINNOW', 'ATTA 5KG',
  'MAIDA', 'SOAP', 'DETERGENT', 'REGISTER', 'PEN SET', 'LASSI', 'PANEER', 'MASALA', 'NAMKEEN',
  'BIRYANI', 'SHAMPOO',
];
const CASH_UNITS = [500, 1000, 2000];

// Clean typography distributions (SPEC §5.2).
const TYPO_CLEAN = {
  charHeight: [10, 0.3],
  strokeWidth: [1.5, 0.08],
  inkDarkness: [0.7, 0.03],
  spacing: [1, 0.05],
  baselineOffset: [0, 0.2],
};

/** True for amount kinds (item-price, subtotal, tax, total, cash, change). */
export function isAmountKind(kind) {
  return AMOUNT_SET.has(kind);
}

/** True for words whose value is meaningful (amounts, date, vendor). */
export function isValueKind(kind) {
  return VALUE_SET.has(kind);
}

/**
 * Formats integer cents. '0.00' → "12.34", '0.0' → "12.3", '0' → "12".
 * @param {number} cents
 * @param {'0.00'|'0.0'|'0'} format
 */
export function formatAmount(cents, format = '0.00') {
  const digits = format === '0.00' ? 2 : format === '0.0' ? 1 : 0;
  return (cents / 100).toFixed(digits);
}

/** Days in month m (1-12) of year y. */
export function daysInMonth(m, y) {
  if (m === 2) return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28;
  return [4, 6, 9, 11].includes(m) ? 30 : 31;
}

/** Calendar validity of a {d,m,y} date. */
export function isValidDate(date) {
  if (!date || !Number.isInteger(date.d) || !Number.isInteger(date.m)) return false;
  return date.m >= 1 && date.m <= 12 && date.d >= 1 && date.d <= daysInMonth(date.m, date.y);
}

const pad2 = (n) => String(n).padStart(2, '0');

/** "dd/mm/yyyy". */
export function formatDate(date) {
  return `${pad2(date.d)}/${pad2(date.m)}/${date.y}`;
}

/** Display text of a value for a word kind. */
export function valueText(kind, value, format = '0.00') {
  if (isAmountKind(kind)) return formatAmount(value, format);
  if (kind === 'date') return formatDate(value);
  return String(value);
}

/** Patch row of a receipt line: line 0 at the top (high y). */
export function lineRow(lineId) {
  return WORLD.height - 3 - 2 * lineId;
}

/** Cash tendered: total rounded up to the next 5, 10 or 20 currency units. */
function cashFor(rng, total) {
  const unit = rng.pick(CASH_UNITS);
  return Math.ceil(total / unit) * unit;
}

function makeWord(id, kind, lineId, x, value, text) {
  return {
    id, kind, lineId, x, y: lineRow(lineId), w: text.length, text,
    trueValue: value, shownValue: value,
    tampered: false, forgeryType: 'none', artifact: false,
    pix: { noise: 0, ela: 0, grid: 0, copymove: false, whiteout: false },
    typo: { charHeight: 0, strokeWidth: 0, inkDarkness: 0, spacing: 0, baselineOffset: 0 },
    format: '0.00', ocrValue: null, ocrConf: null,
  };
}

/** Re-derives `text` (and width) from shownValue after an edit. */
function refreshText(word) {
  word.text = valueText(word.kind, word.shownValue, word.format);
  word.w = word.text.length;
  if (isAmountKind(word.kind)) word.x = WORLD.width - 1 - word.w; // amounts are right-aligned
}

/**
 * Generates a clean receipt: all invariants hold (items sum to subtotal, subtotal + tax = total,
 * cash − total = change, date valid). Also decides per word whether it carries a harmless
 * artifact (a physical property of the paper, independent of tampering).
 * @returns {object} Doc (patches are filled later by generateSignals)
 */
export function generateDocument(rng, params, id) {
  const words = [];
  let wid = 0;
  const centred = (text) => Math.max(0, Math.floor((WORLD.width - text.length) / 2));
  const right = (text) => WORLD.width - 1 - text.length;

  const vendor = rng.pick(VENDORS);
  words.push(makeWord(wid++, 'vendor', 0, centred(vendor), vendor, vendor));

  const y = rng.int(2023, 2025);
  const m = rng.int(1, 12);
  const date = { d: rng.int(1, daysInMonth(m, y)), m, y };
  const dateText = formatDate(date);
  words.push(makeWord(wid++, 'date', 1, centred(dateText), date, dateText));

  const nItems = rng.int(3, 8);
  let line = 2;
  let subtotal = 0;
  for (let i = 0; i < nItems; i++, line++) {
    const label = rng.pick(ITEMS);
    const price = rng.int(99, 2999);
    subtotal += price;
    words.push(makeWord(wid++, 'item-label', line, 1, label, label));
    const t = formatAmount(price);
    words.push(makeWord(wid++, 'item-price', line, right(t), price, t));
  }

  const tax = Math.round(subtotal * TAX_RATE);
  const total = subtotal + tax;
  const cash = cashFor(rng, total);
  const totals = [['SUBTOTAL', 'subtotal', subtotal], ['GST 8%', 'tax', tax], ['TOTAL', 'total', total],
    ['CASH', 'cash', cash], ['CHANGE', 'change', cash - total]];
  for (const [label, kind, value] of totals) {
    words.push(makeWord(wid++, 'label', line, 1, label, label));
    const t = formatAmount(value);
    words.push(makeWord(wid++, kind, line, right(t), value, t));
    line++;
  }

  for (const w of words) w.artifact = rng.chance(params.artifactRate);

  return { id, words, lines: line, forged: false, forgeryTypes: [], patches: null };
}

// ---------------------------------------------------------------- forgery injection (SPEC §5.1)

/** Chooses an edit type; the SPEC's 50/20/15 % weights are renormalised to sum to 1. */
function chooseEditType(rng, params) {
  const r = rng.random() * 85;
  let type = r < 50 ? 'amount-edit' : r < 70 ? 'date-edit' : 'vendor-edit';
  if (type === 'amount-edit' && rng.chance(params.consistentEditRate)) type = 'consistent-edit';
  return type;
}

const FORMAT_UNIT = { '0.0': 10, '0': 100 };

/** Changes a value by ±(10–60 %), never to the same value and never to ≤ 0. */
function perturbAmount(rng, value) {
  const factor = 1 + (rng.chance(0.5) ? 1 : -1) * (0.1 + rng.random() * 0.5);
  let v = Math.max(1, Math.round(value * factor));
  if (v === value) v = value + 1;
  return v;
}

/**
 * Marks a word tampered. On its first tampering an amount word gets an odd format with
 * probability 0.25 (R5 signal). The forger "typed" the value, so an odd-format value must be
 * representable in that format: free edits are rounded to it; propagated values in a
 * consistent edit keep '0.00' unless they happen to be representable (rounding would break
 * the arithmetic the forger is trying to keep).
 */
function markTampered(rng, word, type, roundable) {
  const first = !word.tampered;
  word.tampered = true;
  word.forgeryType = type;
  if (first && isAmountKind(word.kind) && rng.chance(0.25)) {
    const format = rng.chance(0.5) ? '0.0' : '0';
    if (roundable || word.shownValue % FORMAT_UNIT[format] === 0) word.format = format;
  }
  const unit = FORMAT_UNIT[word.format];
  if (unit && word.shownValue % unit !== 0) {
    if (roundable) {
      let v = Math.max(unit, Math.round(word.shownValue / unit) * unit);
      if (v === word.trueValue) v += unit;
      word.shownValue = v;
    } else {
      word.format = '0.00'; // a propagated value the forger cannot round: print it normally
    }
  }
  refreshText(word);
}

function byKind(doc, kind) {
  return doc.words.filter((w) => w.kind === kind);
}

function amountEdit(rng, doc) {
  const target = rng.pick([...byKind(doc, 'item-price'), ...byKind(doc, 'total')]);
  target.shownValue = perturbAmount(rng, target.shownValue);
  markTampered(rng, target, 'amount-edit', true);
}

/** Edits one item price and propagates to subtotal, tax, total, (cash,) change. */
function consistentEdit(rng, doc) {
  const item = rng.pick(byKind(doc, 'item-price'));
  const [sub] = byKind(doc, 'subtotal');
  const [tax] = byKind(doc, 'tax');
  const [total] = byKind(doc, 'total');
  const [cash] = byKind(doc, 'cash');
  const [change] = byKind(doc, 'change');

  const oldItem = item.shownValue;
  item.shownValue = perturbAmount(rng, oldItem);
  markTampered(rng, item, 'consistent-edit', true); // may round the item price
  const delta = item.shownValue - oldItem;

  const before = { sub: sub.shownValue, tax: tax.shownValue, total: total.shownValue, cash: cash.shownValue, change: change.shownValue };
  sub.shownValue += delta;
  tax.shownValue = Math.round(sub.shownValue * TAX_RATE);
  total.shownValue = before.total + delta + (tax.shownValue - before.tax);
  change.shownValue = cash.shownValue - total.shownValue;
  if (change.shownValue < 0) {
    cash.shownValue = cashFor(rng, total.shownValue);
    change.shownValue = cash.shownValue - total.shownValue;
  }
  const pairs = [[sub, before.sub], [tax, before.tax], [total, before.total], [cash, before.cash], [change, before.change]];
  for (const [w, old] of pairs) {
    if (w.shownValue !== old) markTampered(rng, w, 'consistent-edit', false);
  }
}

function dateEdit(rng, doc) {
  const [word] = byKind(doc, 'date');
  const cur = word.shownValue;
  let next;
  if (rng.chance(0.4)) {
    // Invalid date such as 31/02 or 31/04.
    const m = rng.pick([2, 4, 6, 9, 11]);
    next = { d: rng.int(daysInMonth(m, cur.y) + 1, 31), m, y: cur.y };
  } else {
    do {
      next = rng.chance(0.5)
        ? { d: rng.int(1, daysInMonth(cur.m, cur.y)), m: cur.m, y: cur.y }
        : { d: Math.min(cur.d, 28), m: rng.int(1, 12), y: cur.y };
    } while (next.d === cur.d && next.m === cur.m);
  }
  word.shownValue = next;
  markTampered(rng, word, 'date-edit', true);
}

function vendorEdit(rng, doc) {
  const [word] = byKind(doc, 'vendor');
  word.shownValue = rng.pick(VENDORS.filter((v) => v !== word.shownValue));
  markTampered(rng, word, 'vendor-edit', true);
  word.x = Math.max(0, Math.floor((WORLD.width - word.w) / 2));
}

const EDITS = { 'amount-edit': amountEdit, 'consistent-edit': consistentEdit, 'date-edit': dateEdit, 'vendor-edit': vendorEdit };

/**
 * Applies `params.nEdits` forgery edits to the document (mutates it). The caller decides
 * whether the document is forged at all (probability forgeryRate).
 */
export function injectForgery(rng, params, doc) {
  doc.forged = true;
  for (let i = 0; i < params.nEdits; i++) {
    const type = chooseEditType(rng, params);
    EDITS[type](rng, doc);
    if (!doc.forgeryTypes.includes(type)) doc.forgeryTypes.push(type);
  }
  return doc;
}

// ---------------------------------------------------------------- signals (SPEC §5.2)

function pixelSignals(rng, params, word) {
  const pix = { noise: rng.normal(), ela: rng.normal(), grid: rng.normal(), copymove: false, whiteout: false };
  if (word.tampered) {
    const trace = params.pixelTraceStrength * 5;
    for (const k of ['noise', 'ela', 'grid']) if (rng.chance(0.8)) pix[k] += trace;
    pix.copymove = rng.chance(0.3 * params.pixelTraceStrength);
    if (word.forgeryType === 'amount-edit' || word.forgeryType === 'consistent-edit') {
      pix.whiteout = rng.chance(0.25 * params.pixelTraceStrength);
    }
  }
  if (word.artifact) {
    pix.ela += rng.normal(4, 0.7);
    pix.noise += rng.normal(4, 0.7);
  }
  return pix;
}

function typoSignals(rng, params, word) {
  const typo = {};
  for (const [k, [mu, sd]] of Object.entries(TYPO_CLEAN)) typo[k] = rng.normal(mu, sd);
  if (word.tampered) {
    const feats = rng.shuffle([...TYPO_FEATURES]).slice(0, rng.int(1, 2));
    for (const f of feats) {
      const dir = rng.chance(0.5) ? 1 : -1;
      typo[f] += dir * params.typoTraceStrength * 5 * TYPO_CLEAN[f][1];
    }
  }
  return typo;
}

function fillPatches(rng, doc) {
  const n = WORLD.width * WORLD.height;
  const patches = { ela: new Float32Array(n), noise: new Float32Array(n), grid: new Float32Array(n), whiteout: new Uint8Array(n) };
  for (const layer of ['ela', 'noise', 'grid']) {
    const arr = patches[layer];
    for (let i = 0; i < n; i++) arr[i] = rng.normal(0, 0.3);
  }
  for (const w of doc.words) {
    for (let dx = 0; dx < w.w; dx++) {
      const x = w.x + dx;
      if (x < 0 || x >= WORLD.width) continue;
      const i = w.y * WORLD.width + x;
      patches.ela[i] = w.pix.ela + rng.normal(0, 0.2);
      patches.noise[i] = w.pix.noise + rng.normal(0, 0.2);
      patches.grid[i] = w.pix.grid + rng.normal(0, 0.2);
      if (w.pix.whiteout) patches.whiteout[i] = 1;
    }
  }
  doc.patches = patches;
}

/** Fills `pix` and `typo` for every word (after forgery), then the patch layers. */
export function generateSignals(rng, params, doc) {
  for (const w of doc.words) {
    w.pix = pixelSignals(rng, params, w);
    w.typo = typoSignals(rng, params, w);
  }
  fillPatches(rng, doc);
  return doc;
}
