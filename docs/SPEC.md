# Inkspection-ABM — Web Implementation Spec (the build contract)

This spec turns `docs/ARCHITECTURE.md` (originally written for NetLogo) into a **browser app**.
Where this spec and ARCHITECTURE.md disagree, **this spec wins**. Every agent in the build
pipeline codes against the interfaces below; do not change a signature without recording it
in your pipeline log.

## 0. Stack and rules

- Plain JavaScript **ES modules**, no framework, no bundler, **no npm dependencies**.
- `src/sim/**` is the simulation core. It must be **pure**: no DOM, no `window`, no timers.
  It runs in the browser and in Node ≥ 20 unchanged.
- `src/ui/**` is the browser UI. It imports only `src/sim/model.js`, `src/sim/params.js`,
  `src/sim/experiments.js` and `src/sim/metrics.js` (public API below).
- All randomness goes through the seeded RNG (`src/sim/rng.js`). `Math.random` is forbidden
  in `src/sim`. Same seed + same params ⇒ identical results (ARCHITECTURE §13).
- Tests: `node --test tests/` (built-in `node:test`, `node:assert/strict`).
- Serve: `npm start` → `node scripts/serve.mjs` (tiny static server, port 8080). Modules do not
  load over `file://`.

## 1. File layout

```
index.html                 app shell (UI coder)
css/style.css              styles (UI coder)
src/sim/rng.js             seeded RNG
src/sim/params.js          DEFAULT_PARAMS, PARAM_META
src/sim/document.js        receipt generation + forgery injection + signal generation
src/sim/agents/orchestrator.js
src/sim/agents/vision.js
src/sim/agents/ocr.js
src/sim/agents/logic.js
src/sim/agents/adjudicator.js
src/sim/baselines.js
src/sim/metrics.js
src/sim/model.js           state machine (public API)
src/sim/experiments.js     E1–E6 definitions + sweep runner
src/ui/*.js                UI modules (UI coder decides internal split; entry = src/ui/main.js)
scripts/serve.mjs          static server
scripts/run-experiments.mjs  headless E1–E6 → results/*.csv + results/summary.json
tests/*.test.js
```

## 2. RNG — `src/sim/rng.js`

```js
export function createRng(seed)   // returns rng object:
rng.random()        // float in [0,1)   (mulberry32)
rng.int(lo, hi)     // integer in [lo, hi] inclusive
rng.normal(mu=0, sd=1)  // Box–Muller
rng.chance(p)       // boolean, true with probability p
rng.pick(array)
rng.shuffle(array)  // in place, returns array
rng.fork(label)     // new independent rng derived from current seed + string label
```

## 3. Parameters — `src/sim/params.js`

`export const DEFAULT_PARAMS` (frozen) and `export const PARAM_META` (array of
`{ key, label, min, max, step, group, help }` for sliders; switches have `type:'bool'`,
choosers `type:'choice', options:[...]`).

| key | default | range | meaning |
|---|---|---|---|
| seed | 42 | int | RNG seed |
| nDocuments | 200 | 50–1000 | docs per benchmark run (test batch) |
| validationDocs | 150 | 50–500 | docs in the calibration batch (separate rng fork `"validation"`) |
| forgeryRate | 0.165 | 0–0.5 | share of forged docs (stage 6: Find it again!, 163 of 988; was 0.3) |
| nEdits | 1 | 1–3 | edit operations per forged doc |
| consistentEditRate | 0.37 | 0–1 | forger keeps arithmetic valid (stage 6: 27 of 73 amount edits in train+val; was 0.3) |
| pixelTraceStrength | 0.7 | 0–1 | pixel trace left by an edit |
| typoTraceStrength | 0.6 | 0–1 | typography mismatch left by an edit |
| artifactRate | 0.1 | 0–0.3 | per-word chance of a harmless stamp/fold |
| ocrErrorRate | 0.05 | 0–0.2 | per-numeric-word misread chance |
| agentFailureRate | 0 | 0–0.3 | per-agent, per-doc outage chance |
| visionZThreshold | 2.5 | 1–5 | z-score for vision evidence |
| typoZThreshold | 2.5 | 1–5 | z-score for typography evidence |
| ocrConfMin | 0.6 | 0–1 | misread guard threshold |
| misreadWeight | 0.3 | 0–1 | multiplier on semantic score when likely misread |
| signalThreshold | 0.5 | 0–1 | a modality "counts" above this |
| wPix, wTypo, wSem | 1, 1, 1 | 0–2 | fusion weights |
| corroborationBonus | 1 | 0–2 | per extra agreeing modality |
| isolationPenalty | 0.5 | 0–2 | single-modality penalty |
| bias | 2.5 | 0–5 | logistic bias |
| tHigh | 0.85 | 0.5–1 | High-risk tier threshold |
| targetRecall | 0.95 | 0.8–0.99 | calibration target |
| showLayer | 'suspicion' | none/ela/noise/grid/suspicion | UI heatmap layer |

## 4. Data model (plain objects)

World: `WORLD = { width: 40, height: 50 }` patches (exported from `document.js`).

```js
Word = {
  id,              // int, unique within doc
  kind,            // 'vendor'|'date'|'item-label'|'item-price'|'subtotal'|'tax'|'total'|'cash'|'change'|'label'
  lineId,          // int, 0-based receipt line
  x, y, w,         // patch coords: left x, row y, width in patches (h = 1)
  text,            // what is printed (string) — derived from shownValue
  trueValue,       // number (amounts in cents, ints) | string (vendor) | {d,m,y} (date)
  shownValue,      // value on the page after forgery
  tampered,        // GROUND TRUTH boolean
  forgeryType,     // 'none'|'amount-edit'|'date-edit'|'vendor-edit'|'consistent-edit'
  artifact,        // boolean
  pix: { noise, ela, grid, copymove, whiteout },   // numbers (standardized units); copymove/whiteout booleans
  typo: { charHeight, strokeWidth, inkDarkness, spacing, baselineOffset },
  format,          // '0.00' normal | '0.0' | '0' (R5)
  ocrValue,        // null until OCR ran (or OCR agent failed)
  ocrConf,         // null until OCR ran
}
Doc = { id, words: Word[], lines: int, forged: boolean, forgeryTypes: string[],
        patches: { ela: Float32Array, noise: Float32Array, grid: Float32Array, whiteout: Uint8Array } }
        // patch arrays are width*height, index = y*width + x
Evidence = { id, source, modality: 'vision'|'typography'|'semantic', wordId, score /*0..1*/,
             reason /*plain English*/, likelyMisread: boolean }
```

Amounts are integer cents everywhere in the core; format to text only for `text`.

## 5. Document generation — `src/sim/document.js`

```js
export const WORLD
export function setReceiptData(data)               // stage 6: hand over data/receipts.json (parsed)
export function generateDocument(rng, params, id, pool='test')  // clean doc, all invariants hold
export function injectForgery(rng, params, doc)    // mutates doc; sets tampered/forgeryType/signals
export function generateSignals(rng, params, doc)  // fills pix + typo for every word, then patches
export function formatAmount(cents, format='0.00')
```

Receipt template (ARCHITECTURE §4.1): line 0 vendor, line 1 date, lines 2..k items, then
SUBTOTAL, TAX, TOTAL, CASH, CHANGE lines. Item line = an `item-label` word (left) and an
`item-price` word (right). Totals lines = a `label` word + value word.

**Stage 6 (real receipts).** Contents come from a real receipt drawn with the seeded rng from
`data/receipts.json` (genuine receipts of the Find it again! dataset, built on SROIE; see
`data/README.md`): vendor, date, 1–10 item names and amounts, the receipt's own subtotal, tax
and total. Calibration documents (`pool = 'calibration'`, used by `Model.calibrate`) come
from the dataset's train + val templates, test documents (`pool = 'test'`) from its test
templates. Tax is the receipt's own: 6 % GST (label `GST 6%`, `doc.taxRate = 0.06`) when
printed separately, else 0 (label `TAX`, `doc.taxRate = 0`). Cash and change are the
receipt's own when printed; otherwise cash = total rounded up to the next RM 10, 50 or 100
(1000, 5000 or 10000 cents). A template without a date gets a drawn one. The core reads no
files: Node loads the data with `scripts/load-receipts.mjs`, the browser with `fetch` in
`src/ui/main.js`; `generateDocument` throws if `setReceiptData` was not called.
*(Before stage 6: synthetic vendors/items, 3–8 items, tax = round(subtotal × 0.08), cash rounded
to 500/1000/2000 cents.)* Invariants: `sum(items) = subtotal`, `subtotal + tax = total`,
`cash − total = change`, date valid. Lines placed every 2 rows starting at y = height−3
going down (higher y is visually top in the UI's flipped view — UI must render line 0 at top).

### 5.1 Forgery injection (doc is forged with probability `forgeryRate`, decided by caller)
Repeat `nEdits` times, choose type from the dataset's empirical mix (stage 6; train + val forged
receipts): amount 57.5 %, date-edit 35.4 %, vendor-edit 7.1 % *(was 50/20/15, renormalised)*; then
with probability `consistentEditRate` an amount-edit is upgraded to **consistent-edit**:
- **amount-edit:** pick an item-price or total; change by ±(10–60 %); mark tampered. Arithmetic now breaks.
- **consistent-edit:** change an item price and propagate to subtotal, tax (at `doc.taxRate`), total, change
  (cash unchanged unless change would go negative → raise cash). All modified words tampered.
- **date-edit:** change day/month; with probability 0.4 the new date is invalid (e.g. 31/02).
- **vendor-edit:** replace vendor string. No semantic signal possible.
- Each tampered amount: with probability 0.25 its `format` differs from '0.00' (R5 signal).

### 5.2 Signal generation (standardized units, clean ≈ N(0,1))
For each word, each of `noise, ela, grid` = `rng.normal(0,1)`.
- **Tampered word:** each of the three checks independently "fires" with probability 0.8; when it
  fires add `pixelTraceStrength × 5`. `copymove = rng.chance(0.3 × pixelTraceStrength)`;
  `whiteout = rng.chance(0.25 × pixelTraceStrength)` for amount/consistent edits.
  With pixelTraceStrength = 0 there is **no** pixel signal at all.
- **Artifact word** (`artifact` true with prob `artifactRate`, independent of tampering):
  add `rng.normal(4, 0.7)` to `ela` and `noise` only. No typography change.
- **Typography:** clean: charHeight N(10, 0.3), strokeWidth N(1.5, 0.08), inkDarkness N(0.7, 0.03),
  spacing N(1, 0.05), baselineOffset N(0, 0.2). Tampered: pick 1–2 of
  {charHeight, strokeWidth, inkDarkness, baselineOffset}; shift by `typoTraceStrength × 5 × sd` in a
  random direction.
- **Patches:** background value N(0, 0.3) per patch per layer; each word's cells get its word value
  plus small N(0, 0.2) noise. `whiteout` patch = 1 under whiteout words.

## 6. Agents (one module each). Every agent exports a class with this shape:

```js
class XAgent {
  constructor({ id, ...config })
  failed        // boolean, set by orchestrator per doc
  x, y          // current patch position (UI animates these)
  step(ctx)     // performs ONE tick of work; returns true when finished with this doc
}
ctx = { doc, params, rng, evidence /* EvidenceStore */, tick }
```

`EvidenceStore` (in `agents/orchestrator.js`): `add({source, modality, wordId, score, reason, likelyMisread=false}) → Evidence` (assigns increasing `id`), `all()`, `forWord(wordId)`, `byModality(m)`.

- **Orchestrator** (`orchestrator.js`): `createAgents(params)` builds 5 vision agents
  (`check ∈ ela, noise, jpeg-grid, copy-move, whiteout`), 1 OCR agent per line (created per doc),
  5 logic agents (R1–R5), 1 adjudicator. `prepareDoc(rng, params, doc, agents)` applies
  `agentFailureRate` (each agent independently `failed = rng.chance(p)`; adjudicator never fails).
- **Vision** (`vision.js`): each tick a vision agent moves to the next receipt line (y = that line's row)
  and inspects the words on it. For `ela/noise/jpeg-grid`: z = (value − line median) / line MAD-sd
  (MAD × 1.4826, floor 0.5; if line has < 3 words use the doc-wide median/sd). If z > visionZThreshold
  → evidence, `score = min(1, 0.5 + (z − visionZThreshold) / 4)`. `copy-move` / `whiteout`: boolean →
  evidence score 0.8 / 0.9. Copy-move ignores words whose text length ≤ 2 (small-token filter).
  Source string `vision-<check>`. Done after the last line.
- **OCR** (`ocr.js`): one agent per line, finishes in 1 tick. OCR step: numeric words misread with
  probability `ocrErrorRate` (one digit changed in ocrValue, `ocrConf = U(0.3, 0.6)`), else
  `ocrValue = shownValue`, `ocrConf = U(0.8, 1.0)`. Non-numeric words always read correctly.
  Typography step: compare each **value** word (item-price/subtotal/tax/total/cash/change/date/vendor)
  against **all other words of the document** (leave-one-out; all words share the receipt font) —
  line-only comparison is degenerate with 1–2 words per line (deviation from ARCHITECTURE §5.4).
  Per feature, `t = (x − mean) / (sd · √(1 + 1/n))` over the n other words, which is Student-t with
  n − 1 df under clean noise; it is converted to the **normal-equivalent |z|** with the same two-sided
  tail probability, so the threshold keeps its normal-z meaning. *(Stage-3 change: the earlier
  per-class median/MAD reference of 8–13 words gave ≈ 18 % false typography evidence on clean words
  instead of the nominal ≈ 4.9 % for max-of-4 |z| > 2.5.)* `typoZ = max |z|` over the four features;
  if > typoZThreshold → evidence `source 'typography'`, `score = min(1, 0.5 + (typoZ − typoZThreshold) / 4)`.
  Failed OCR agent: its line's words keep `ocrValue = null`, no typography evidence.
- **Logic** (`logic.js`): one agent per rule, 1 tick each, run **after** all phase-2 agents finished.
  Works on `ocrValue` only. If any involved word has `ocrValue === null` → rule skipped.
  R1 items sum = subtotal (involved: items + subtotal); R2 subtotal + tax = total; R3 cash − total = change;
  R4 date valid; R5 all amounts use format '0.00' (involved: the odd-format words only).
  Failure → one evidence item per involved word, `score 0.8` (R5: 0.6), source `semantic-R1`…
  Misread guard: if any involved word has `ocrConf < ocrConfMin`, `likelyMisread = true`, score ×
  `misreadWeight`, reason says "likely OCR misread".
- **Adjudicator** (`adjudicator.js`): ARCHITECTURE §5.7 with two deviations:
  (1) a word with **no modality above `signalThreshold` (nSig = 0)** gets `p = 0` — this includes
  words with no evidence at all (otherwise the logistic floor σ(−bias) ≈ 0.08 per word saturates the
  noisy-OR over ~25 words). Evidence below the threshold does not count, so a misread-guarded rule
  failure (0.8 × misreadWeight 0.3 = 0.24) contributes nothing *(stage-3 Orchestrator ruling; the
  original fix covered only evidence-free words)*; (2) a modality whose weight is 0 does not count
  towards nSig, so the E5 ablations really switch the modality off (no corroboration bonus from it). Exports
  `fuseWord(evList, params) → { sPix, sTypo, sSem, nSig, raw, p }` and
  `adjudicate(doc, evidence, params) → { wordScores: Map<wordId, fuseResult>, docScore, tier, report }`.
  Tier uses `params.tHigh` and the calibrated `tReview` (passed in params as `tReview`, default 0.5).
  `report` = array of lines: for each word with p ≥ 0.5, `"#<wordId> '<text>' p=0.87 — [ev 12, 15, 19] <reasons>"`.
  Never mention a word without an evidence id.

## 7. Baselines — `src/sim/baselines.js`

`export const SYSTEMS = ['classic-ela', 'vision-only', 'rules-only', 'naive-fusion', 'inkspection']`
`export function scoreAllSystems(doc, evidence, adjudication, params) → { [system]: { docScore, wordScores: Map<wordId, number> } }`
- classic-ela: per-word z of `pix.ela` vs doc median/MAD; word score = sigmoid(z − visionZThreshold); doc = max.
  (Uses raw signals, ignores agent failures — it is an independent classic tool.)
- vision-only: word = max vision-evidence score; doc = noisy-OR.
- rules-only: word = max semantic score **without** misread guard (i.e. raw 0.8/0.6); doc = max.
- naive-fusion: doc = (vision-only doc + rules-only doc) / 2; word = average of the two word scores.
- inkspection: adjudicator output.

## 8. Metrics — `src/sim/metrics.js`

```js
export function confusion(scores, labels, threshold) → { tp, fp, tn, fn }
export function prf(c) → { accuracy, precision, recall, f1 }   // 0 when undefined
export function prAuc(scores, labels)   // average precision
export function rocAuc(scores, labels)
export function ece(probs, labels, bins=10)
export function thresholdForRecall(scores, labels, targetRecall) // highest t with recall ≥ target
export function meanCI(values) → { mean, lo, hi }   // 95 % normal approx
```

## 9. Model — `src/sim/model.js` (public API used by UI and experiments)

```js
export function createModel(params)  // params merged over DEFAULT_PARAMS
model.params
model.phase        // 1..5 (ARCHITECTURE §6); 0 = not started
model.tick         // global tick counter
model.doc          // current Doc
model.agents       // { orchestrator, vision: [], ocr: [], logic: [], adjudicator }
model.evidence     // EvidenceStore for current doc
model.adjudication // last adjudicate() result or null
model.systemScores // last scoreAllSystems() result or null
model.history      // array of per-doc records (below)
model.step()       // advance ONE tick of the state machine
model.runDocument()        // step until the current document reaches phase 5; returns record
model.calibrate()          // runs params.validationDocs docs on rng fork "validation", sets
                           //   model.thresholds[system] = thresholdForRecall(..., targetRecall)
                           //   and params.tReview = thresholds.inkspection; does NOT touch history
model.runBenchmark(n = params.nDocuments, onProgress?) // calibrate (if not yet) then run n docs
model.summary()            // { [system]: { accuracy, precision, recall, f1, prAuc, rocAuc, ece,
                           //   workload, wordPrecision, wordRecall, wordF1 }, evidencePerDoc, ticksPerDoc,
                           //   catchMatrix: { [forgeryType]: { [system]: caughtRate } } }
model.exportCsv()          // per-doc history rows as CSV string
```

Phases: 1 orchestrator (generate doc, decide forged with `forgeryRate`, inject, signals, failures),
2 vision + OCR agents step together (lasts until all vision agents done — one tick per line),
3 logic agents, 4 adjudicator + baselines + metrics record, 5 next document.
**Per-doc record:** `{ docId, forged, forgeryTypes, scores: {system: docScore}, flagged: {system: bool},
wordTruth: [...tampered wordIds], wordFlags: {system: [wordIds with word score ≥ 0.5]}, nEvidence, ticks }`.
`flagged[system] = docScore ≥ thresholds[system]` (threshold 0.5 before calibration).
Workload = share of docs flagged (routed to review) at the calibrated threshold.

## 10. Experiments — `src/sim/experiments.js`

```js
export const EXPERIMENTS = { E1: { name, param, values: [...], overrides? }, ... E6 }
export async function runExperiment(key, { reps = 10, baseParams, nDocuments = 200, onProgress }) →
  rows: [{ experiment, param, value, system, metric, mean, lo, hi }]
```
E1 pixelTraceStrength 0..1 step .1; E2 consistentEditRate 0..1 step .1; E3 ocrErrorRate 0..0.2 step .02;
E4 artifactRate 0..0.3 step .03; E5 ablation values: ['full','no-pix','no-typo','no-sem','no-corroboration']
(sets the weight/bonus to 0); E6 agentFailureRate 0..0.3 step .03. Metrics recorded: f1, prAuc, workload,
recall, precision. Rep r uses seed = baseParams.seed + r. Must `await` a resolved promise between reps
so the browser UI stays responsive.

`scripts/run-experiments.mjs [E1 E2 ...] [--reps 10] [--docs 200]` writes `results/<E>.csv` and
`results/summary.json`.

## 11. UI (ARCHITECTURE §12)

Single page. Left: canvas world view (receipt rendered like paper: words as text in a monospace
receipt font at their patch positions, line 0 at top; heatmap overlay per `showLayer`; vision agents
drawn as colored markers moving line by line during phase 2; OCR agents as markers at line starts;
evidence links drawn from a flagged word to small evidence dots in the margin; tampered words
outlined only when "Show ground truth" switch is on). Right: grouped sliders/switches generated
from `PARAM_META`, monitors (phase, tick, doc #, doc score, tier). Below: plots — running F1 per
system (line), review workload per system (bar), score histogram forged vs clean (inkspection),
catch matrix table (forgery type × system). Bottom: audit report output. Buttons: Setup, Step (one
tick), Go/Pause (animated ticks, speed slider), Step document, Run benchmark (with progress), Export
CSV. A second tab "Experiments": choose E1–E6 + reps, run in-browser, plot metric vs. swept value per
system with CI bands, download CSV. Plots are hand-drawn on `<canvas>` (no libraries).
Use one consistent colour per system across all plots.
