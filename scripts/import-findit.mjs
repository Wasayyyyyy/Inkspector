// Converts the "Find it again!" receipt dataset (ICDAR 2023, L3i) into data/receipts.json.
// Not part of the simulation: run once after unzipping the dataset into data/findit2/.
//
//   node scripts/import-findit.mjs [--src data/findit2] [--out data/receipts.json]
//
// Only the OCR transcriptions (<split>/<id>.txt) and the label files (<split>.txt) are read;
// the images are not needed. Every genuine receipt whose contents can be parsed *and checked*
// (the extracted item amounts must add up to the receipt's own printed total) becomes a
// template. Forged receipts are used only for their annotations, which give the empirical
// forgery mix; their contents were edited by the forgers and are never used as templates.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const SRC = opt('--src', join(ROOT, 'data', 'findit2'));
const OUT = opt('--out', join(ROOT, 'data', 'receipts.json'));
const SPLITS = ['train', 'val', 'test'];

// Receipt canvas limits (src/sim/document.js: WORLD is 40 columns; lines 0..16 keep the receipt
// above the agents drawn at the bottom of the world).
const MAX_ITEMS = 10;
const VENDOR_MAX = 36;
const LABEL_MAX = 22;
const MAX_CENTS = 999999; // 9999.99: keeps a right-aligned amount within 7 columns

// ------------------------------------------------------------------ file formats

/** RFC 4180 CSV → array of rows (quoted fields may hold commas and newlines). */
export function parseCsv(text) {
  const rows = []; let row = []; let f = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(f); rows.push(row); row = []; f = '';
    } else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.length > 1 || r[0]);
}

/** Parses a Python literal (the annotations are Python dict reprs, not JSON). */
export function parsePy(s) {
  let i = 0;
  const ws = () => { while (/\s/.test(s[i])) i++; };
  const seq = (end, add) => {
    i++; ws();
    if (s[i] === end) { i++; return; }
    for (;;) {
      add(); ws();
      if (s[i] === ',') { i++; ws(); if (s[i] === end) { i++; return; } continue; }
      if (s[i] === end) { i++; return; }
      throw new Error(`expected ',' or '${end}' at ${i}`);
    }
  };
  function val() {
    ws();
    const c = s[i];
    if (c === '{') {
      const o = {};
      seq('}', () => { const k = val(); ws(); if (s[i++] !== ':') throw new Error(`expected ':' at ${i}`); o[k] = val(); });
      return o;
    }
    if (c === '[' || c === '(') { const a = []; seq(c === '[' ? ']' : ')', () => a.push(val())); return a; }
    if (c === "'" || c === '"') {
      i++; let out = '';
      while (s[i] !== c) {
        if (i >= s.length) throw new Error('unterminated string');
        if (s[i] === '\\') { const n = s[i + 1]; out += n === 'n' ? '\n' : n === 't' ? '\t' : n; i += 2; } else out += s[i++];
      }
      i++; return out;
    }
    const m = /^(True|False|None|-?\d+(?:\.\d+)?(?:e-?\d+)?)/.exec(s.slice(i, i + 40));
    if (!m) throw new Error(`unexpected '${s.slice(i, i + 15)}' at ${i}`);
    i += m[0].length;
    return m[0] === 'True' ? true : m[0] === 'False' ? false : m[0] === 'None' ? null : Number(m[0]);
  }
  return val();
}

// ------------------------------------------------------------------ forgery annotations

/** Annotated entity type → model edit type (null = no counterpart in the model). */
function editTypeOf(entities) {
  const out = [];
  const has = (e) => entities.includes(e);
  // Product and Total/payment edited together = the forger kept the arithmetic consistent.
  if (has('Product') && has('Total/payment')) out.push('consistent-edit');
  else if (has('Product') || has('Total/payment')) out.push('amount-edit');
  if (has('Metadata')) out.push('date-edit'); // metadata edits are mostly the purchase date
  if (has('Company')) out.push('vendor-edit');
  return out;
}

function readAnnotations(raw) {
  if (!raw || raw === '0') return { entities: [], software: null };
  const a = parsePy(raw);
  const entities = new Set();
  for (const r of a.regions ?? []) {
    const ra = r.region_attributes ?? {};
    if (ra['Original area'] === 'yes') continue; // copied original content, not a modification
    if (ra['Entity type']) entities.add(ra['Entity type']);
  }
  return { entities: [...entities].sort(), software: a.file_attributes?.['Software used'] ?? null };
}

// ------------------------------------------------------------------ transcription parsing

const MONEY = /^(?:RM\s*)?(\d{1,4}(?:,\d{3})?\.\d{2})\s*(?:SR|ZR|S|Z|T|E|\*|X|R)?\s*\*?$/i;
const cents = (s) => Math.round(Number(s.replace(/,/g, '')) * 100);

function moneyOf(line) {
  const m = MONEY.exec(line.trim());
  return m ? cents(m[1]) : null;
}

const MONTHS = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
const dim = (m, y) => (m === 2 ? ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31);
const okDate = (d, m, y) => y >= 2010 && y <= 2020 && m >= 1 && m <= 12 && d >= 1 && d <= dim(m, y);
const year = (y) => (y < 100 ? 2000 + y : y);

/** First plausible calendar date in the transcription, as {d, m, y}. */
function findDate(lines) {
  const pats = [
    [/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/, (a) => [+a[1], +a[2], year(+a[3])]],
    [/\b(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})\b/, (a) => [+a[3], +a[2], +a[1]]],
    [/\b(\d{1,2})[\s-]*(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*[\s,-]*(\d{2,4})\b/i, (a) => [+a[1], MONTHS[a[2].toUpperCase()], year(+a[3])]],
  ];
  for (const line of lines) {
    for (const [re, get] of pats) {
      const a = re.exec(line);
      if (!a) continue;
      const [d, m, y] = get(a);
      if (okDate(d, m, y)) return { d, m, y };
    }
  }
  return null;
}

const COMPANY = /\b(SDN\.?\s*BHD|BHD|ENTERPRISE|TRADING|RESTAURANT|RESTORAN|STORE|MART|SHOP|CAFE|MARKET|HARDWARE|STATIONERY|BOOK|HOLDINGS|BAKERY|KEDAI|PERNIAGAAN|SYARIKAT|FOOD|PHARMACY|SUPERMARKET|HYPERMARKET|TRADERS|INDUSTRIES|CORPORATION|GIFT|MAKANAN|KITCHEN|TEA|LIMITED|LTD)\b/i;

/** The shop name: a company-like line near the top, else the first line with letters. */
const NOT_VENDOR = /INVOICE|RECEIPT|GOODS SOLD|THANK|WELCOME|CASH\b|TEL\b|GST|DATE|^NO\b|^REF\b|FEEDBACK|COMPLAINT|VOUCHER|POINTS|^TQ\b|SHOPPING|JALAN|\bJLN\b|\bSEK\b|^PT\s?\d|^OFF\b|^LOT\b/i;
/** Legal-form words that do not name a shop on their own ("SDN BHD" printed under the name). */
const LEGAL_ONLY = /^(&\s*)?([A-Z]{1,3}\.?\s*)?(CO\.?|SDN\.?|BHD\.?|S\/B\.?|\s)+$/i;

function findVendor(lines) {
  const top = lines.slice(0, 6);
  const ok = (l) => !NOT_VENDOR.test(l) && /[A-Z]{3}/i.test(l) && !/^\(?\d/.test(l) && !findDate([l]) && !/DARUL|SELANGOR|JOHOR|PERAK|KEDAH|PAHANG/i.test(l);
  let k = top.findIndex((l) => ok(l) && COMPANY.test(l));
  if (k < 0) k = top.findIndex((l) => ok(l) && !/^\(|^\d/.test(l));
  if (k < 0) return null;
  let name = top[k].replace(/\(.*?\)/g, '').trim();
  // A name broken over two lines ("TEA LEAF" / "& CO SDN BHD", "XYZ" / "SDN BHD"): join them.
  if ((LEGAL_ONLY.test(name) || /^&/.test(name)) && k > 0 && ok(top[k - 1])) name = `${top[k - 1]} ${name}`;
  if (LEGAL_ONLY.test(name)) return null;
  // Drop the Malaysian legal form and country ("SDN BHD", "S/B", "PLT", "MALAYSIA"): the shop
  // name itself is kept as printed.
  name = tidy(name, 60).replace(/\bMALAYSIA\b/g, ' ').replace(/\s*\b(SDN\.?\s*BHD\.?|S\/B\.?|BHD\.?|PLT|SB)\s*$/, '').trim();
  return name ? tidy(name, VENDOR_MAX) : null;
}

/**
 * Malay (and Malaysian food-name) words. Receipts whose shop or item names contain one are
 * dropped, so every receipt the app shows reads in English (team decision, 2026-12-14).
 */
const MALAY = /\b(KEDAI|KEDA|RESTORAN|PERNIAGAAN|SYARIKAT|PASARAYA|BORONG|FARMASI|MAKANAN|KOPITIAM|UDANG|KERING|PASIR|HALUS|KASAR|SIMEN|BESI|BATU|KAPUR|AIR|BEG|GUNI|TEH|AYAM|NASI|LEMAK|MEE|IKAN|BILIS|SUSU|GULA|ROTI|KOPI|BIHUN|KUEH|KUIH|SAYUR|DAGING|TELUR|MINYAK|SAPI|KAMPUNG|HASIL|INDAH|PULAU|KETAM|SATU|SAYANG|BUKU|LAKSA|ASAM|BOI|MAJU|PINTAR|GUDANG|CENDOL|ONDEH|KETAYAP|CINCAU|KAYA|BERAS|TEPUNG|JAGUNG|CAP|TOLAK|TANGAN|GETAH|HITAM|OREN|TIMBANG|PAPAN|SEJUK|PEK|KOPEK|SOS|SUA|BAK|KUT|LIGAMAS|CINWA|TONG|HOU|CHEONG|KERABU\w*|OTAK|KAILAN|PNEAH|CHERAS|SUBANG|TEBRAU)\b/i;

function tidy(s, max) {
  let t = s.toUpperCase().replace(/[^A-Z0-9 &.'/@%+-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (t.length > max) t = t.slice(0, max).replace(/\s+\S*$/, '') || t.slice(0, max);
  return t;
}

const NOT_ITEM = /TOTAL|SUB|GST|TAX|CASH|CHANGE|ROUND|DISC|QTY|AMOUNT|PRICE|ITEM\b|ITEM\(S\)|INVOICE|RECEIPT|CASHIER|TEL\b|FAX|DATE|TIME|NO\b|NO\.|THANK|PAYMENT|TENDER|BALANCE|VISA|MASTER|CARD|CHEQUE|DESC|UNIT|U\/P|S\/PRICE|SALESPERSON|REF|COUNTER|TABLE|MEMBER|POINT|SAVING|EXCL|INCL|SUMMARY|RM\b|GOODS|RETURN|REFUND|EXCHANGE|JALAN|JLN|TAMAN|LOT\b|SELANGOR|JOHOR|KUALA|LUMPUR|DOC|BILL|SERVED|OPERATOR|POS\b|TRANS|PAX|CODE|SHOPPING HOURS|POSTED|^WALK\b|QUANTITY/i;

const ADDRESS = /BANDAR|SEKSYEN|SEKYSEN|KAWASAN|PERINDUSTRIAN|CO[.\s-]*REG|WWW\.|\.COM|GST\s*ID|ROC\b|MALAYSIA|DARUL|PETALING|SHAH ALAM|NEGERI|PUCHONG|KLANG|CHERAS|SETIA|SERI\b|PROMOTER|TERMINAL|STATION|CUSTOMER|ADDRESS|NAME\b|OWNED BY|SDN|BHD|ENTERPRISE|MARKETING|TRADING|PERNIAGAAN|SYARIKAT/i;
const HEADER = /^(ITEM|ITEMS|DESCRIPTION|DESC\.?|QTY|QUANTITY|PRICE|AMOUNT|AMT|U\/P|S\/PRICE|UNIT PRICE|ITEM\/DESC\.?|QTY ITEM|ITEM QTY|RM|\(RM\)|TAX|DISC%?|PRODUCT|PARTICULARS?)\b.{0,24}$/i;

/** Item-description lines: start with a letter, real words, not a receipt keyword or address. */
function isLabel(line) {
  const t = line.trim();
  if (!/^[A-Z(-]/i.test(t)) return false;
  if (!/[A-Z]{3}/i.test(t)) return false;
  if (/^[A-Z]{1,3}$/i.test(t)) return false; // tax / unit codes such as ZRL, SR, PKT
  if (/\bHRS\b|\b(MON|TUE|WED|THU|FRI|SAT|SUN)\s*-\s*(MON|TUE|WED|THU|FRI|SAT|SUN)\b/i.test(t)) return false; // opening hours
  const digits = (t.match(/\d/g) ?? []).length;
  if (digits / t.length > 0.4) return false;
  return !NOT_ITEM.test(t) && !ADDRESS.test(t);
}

/**
 * Picks the item amounts: the subset of money tokens before the totals block that sums exactly
 * to `target`. Later tokens are preferred (a line amount follows its unit price), so the search
 * walks the candidates from the end. Returns token indices in reading order, or null.
 */
function subsetSum(values, target, maxItems) {
  let nodes = 0;
  const pick = [];
  const suffixMax = []; // max achievable sum from indices 0..k
  let acc = 0;
  for (let k = 0; k < values.length; k++) { acc += values[k]; suffixMax[k] = acc; }
  function go(k, rest) {
    if (rest === 0) return true;
    if (k < 0 || pick.length >= maxItems || ++nodes > 200000 || suffixMax[k] < rest) return false;
    if (values[k] <= rest) {
      pick.push(k);
      if (go(k - 1, rest - values[k])) return true;
      pick.pop();
    }
    return go(k - 1, rest);
  }
  return go(values.length - 1, target) ? pick.reverse() : null;
}

/**
 * Extracts {vendor, date, items, subtotal, tax, total, cash, change} from a transcription, or
 * returns { reason } when the receipt cannot be parsed and checked.
 */
export function parseReceipt(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const vendor = findVendor(lines);
  const date = findDate(lines);

  const money = lines.map(moneyOf);
  // The totals block starts at the first line naming a total (TOTAL QTY counts: it ends items).
  const totIdx = lines.findIndex((l) => /\b(SUB[\s-]?TOTAL|TOTAL|NETT|GRAND|ITEM\(S\)|QTY\(S\))\b/i.test(l));
  if (totIdx < 0) return { reason: 'no totals block' };
  const after = money.slice(totIdx).filter((v) => v !== null && v > 0);
  if (after.length === 0) return { reason: 'no amounts after totals' };

  // Candidate totals: amounts in the totals block, largest first, those printed twice first.
  const count = new Map();
  for (const v of after) count.set(v, (count.get(v) ?? 0) + 1);
  const totals = [...count.keys()].sort((a, b) => (count.get(b) > 1) - (count.get(a) > 1) || b - a);

  const itemIdx = [];
  for (let k = 0; k < totIdx; k++) if (money[k] !== null && money[k] > 0) itemIdx.push(k);
  if (itemIdx.length === 0) return { reason: 'no item amounts' };
  const values = itemIdx.map((k) => money[k]);

  for (const total of totals.slice(0, 6)) {
    if (total > MAX_CENTS) continue;
    // Exclusive tax: a printed GST amount g with subtotal + g = total and g ≈ 6 % of subtotal;
    // otherwise the items add up to the total itself (no tax line or tax included in prices).
    const taxes = after.filter((g) => g < total && Math.abs(Math.round((total - g) * 0.06) - g) <= 1);
    for (const tax of [...new Set(taxes), 0]) {
      const subtotal = total - tax;
      const picked = subsetSum(values, subtotal, MAX_ITEMS + 1);
      if (!picked) continue;
      if (picked.length > MAX_ITEMS) return { reason: `more than ${MAX_ITEMS} items` };
      // Labels: description lines inside the item table (after its header, or after the date
      // line), each amount paired with the nearest unused description above it.
      const items = pairLabels(lines, money, totIdx, picked.map((q) => itemIdx[q]), vendor);
      if (!items) return { reason: 'fewer item names than amounts' };
      // Cash and change as printed, when they agree with the total.
      let cash = null;
      let change = null;
      for (const c of after) {
        if (c > total && after.includes(c - total)) { cash = c; change = c - total; break; }
      }
      return { vendor, date, items, subtotal, tax, total, cash, change };
    }
  }
  return { reason: 'item amounts do not add up to any printed total' };
}

function pairLabels(lines, money, totIdx, amountLines, vendor) {
  let start = -1;
  for (let k = 0; k < totIdx; k++) if (HEADER.test(lines[k])) start = k;
  if (start < 0) start = lines.findIndex((l, k) => k < totIdx && findDate([l]));
  if (start < 0) start = Math.min(4, totIdx - 1);
  const cand = [];
  for (let k = start + 1; k < totIdx; k++) {
    if (money[k] === null && isLabel(lines[k]) && tidy(lines[k], 40) !== vendor) cand.push(k);
  }
  if (cand.length < amountLines.length) return null;
  const used = new Set();
  const out = [];
  for (const a of amountLines) {
    let best = -1;
    for (const k of cand) if (!used.has(k) && k < a) best = k; // nearest above
    if (best < 0) best = cand.find((k) => !used.has(k)); // descriptions printed after amounts
    used.add(best);
    out.push(best);
  }
  return out.map((k, j) => ({ label: tidy(lines[k].replace(/^[-*\s]+/, ''), LABEL_MAX), cents: money[amountLines[j]] }));
}

// ------------------------------------------------------------------ main

function main() {
  if (!existsSync(join(SRC, 'train.txt'))) {
    console.error(`Dataset not found in ${SRC}. Unzip findit2.zip there first (see data/README.md).`);
    process.exit(1);
  }
  const receipts = [];
  const dropped = {};
  const unmapped = {};
  const mixBySplit = {};
  const stats = { total: 0, forged: 0, genuine: 0 };

  for (const split of SPLITS) {
    const [head, ...rows] = parseCsv(readFileSync(join(SRC, `${split}.txt`), 'utf8'));
    const col = Object.fromEntries(head.map((h, k) => [h.trim(), k]));
    mixBySplit[split] = { forged: 0, 'amount-edit': 0, 'consistent-edit': 0, 'date-edit': 0, 'vendor-edit': 0 };
    for (const r of rows) {
      stats.total++;
      const id = r[col.image].replace(/\.png$/i, '');
      const forged = r[col.forged] === '1';
      if (forged) {
        stats.forged++;
        const { entities, software } = readAnnotations(r[col['forgery annotations']]);
        const types = editTypeOf(entities);
        for (const e of entities) if (!['Product', 'Total/payment', 'Metadata', 'Company'].includes(e)) unmapped[e] = (unmapped[e] ?? 0) + 1;
        if (types.length === 0) unmapped['(receipt with no mapped edit)'] = (unmapped['(receipt with no mapped edit)'] ?? 0) + 1;
        mixBySplit[split].forged++;
        for (const t of types) mixBySplit[split][t]++;
        receipts.push({ id, split, forged: true, entities, edits: types.map((type) => ({ type })), software });
        continue;
      }
      stats.genuine++;
      const path = join(SRC, split, `${id}.txt`);
      if (!existsSync(path)) { dropped['transcription missing'] = (dropped['transcription missing'] ?? 0) + 1; continue; }
      const res = parseReceipt(readFileSync(path, 'utf8'));
      if (res.reason) { dropped[res.reason] = (dropped[res.reason] ?? 0) + 1; continue; }
      if (!res.vendor) { dropped['no vendor line'] = (dropped['no vendor line'] ?? 0) + 1; continue; }
      if (MALAY.test(res.vendor) || res.items.some((it) => MALAY.test(it.label))) {
        dropped['Malay words in shop or item names'] = (dropped['Malay words in shop or item names'] ?? 0) + 1;
        continue;
      }
      receipts.push({
        id, split, forged: false,
        digitalAnnotation: r[col['digital annotation']] === '1',
        handwrittenAnnotation: r[col['handwritten annotation']] === '1',
        ...res,
      });
    }
  }

  const templates = receipts.filter((x) => !x.forged);
  const mix = { 'amount-edit': 0, 'consistent-edit': 0, 'date-edit': 0, 'vendor-edit': 0 };
  for (const s of ['train', 'val']) for (const t of Object.keys(mix)) mix[t] += mixBySplit[s][t];
  const mixTotal = Object.values(mix).reduce((a, b) => a + b, 0);
  const forgeryMix = Object.fromEntries(Object.entries(mix).map(([k, v]) => [k, +(v / mixTotal).toFixed(4)]));

  const out = {
    source: 'Find it again! receipt forgery dataset (ICDAR 2023, L3i, La Rochelle University), built on SROIE',
    generatedBy: 'scripts/import-findit.mjs',
    currency: 'RM',
    counts: {
      receipts: stats.total, forged: stats.forged, genuine: stats.genuine, templates: templates.length,
      templatesBySplit: Object.fromEntries(SPLITS.map((s) => [s, templates.filter((x) => x.split === s).length])),
    },
    // Share of each edit type among the mapped edits of the forged train+val receipts.
    forgeryMix,
    forgeryMixCounts: mixBySplit,
    forgedShare: +(stats.forged / stats.total).toFixed(4),
    receipts,
  };
  writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');

  // ---- report
  const n = templates.length;
  const items = templates.map((t) => t.items.length);
  const hist = {};
  for (const k of items) hist[k] = (hist[k] ?? 0) + 1;
  console.log(`Receipts: ${stats.total} (${stats.forged} forged = ${(100 * out.forgedShare).toFixed(1)} %, ${stats.genuine} genuine)`);
  console.log(`Templates kept: ${n} of ${stats.genuine} genuine (${(100 * n / stats.genuine).toFixed(1)} %) by split`, out.counts.templatesBySplit);
  console.log('Dropped genuine receipts:', dropped);
  console.log('Edit mix (train+val forged receipts):', mix, '→', forgeryMix);
  console.log('Edit mix by split:', mixBySplit);
  console.log('Unmapped annotations:', unmapped);
  console.log('Items per template:', hist, `mean ${(items.reduce((a, b) => a + b, 0) / n).toFixed(2)}`);
  console.log('Templates with: date', templates.filter((t) => t.date).length, '· exclusive tax', templates.filter((t) => t.tax > 0).length,
    '· cash/change', templates.filter((t) => t.cash !== null).length);
  console.log(`Wrote ${OUT}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
