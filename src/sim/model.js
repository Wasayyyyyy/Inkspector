// The model: a tick-driven state machine over the 5 pipeline phases (ARCHITECTURE §6, SPEC §9).
import { createRng } from './rng.js';
import { DEFAULT_PARAMS } from './params.js';
import { createAgents, prepareDoc, EvidenceStore } from './agents/orchestrator.js';
import { scoreAllSystems, SYSTEMS } from './baselines.js';
import { confusion, prf, prAuc, rocAuc, ece, thresholdForRecall } from './metrics.js';

const WORD_FLAG = 0.5; // word-level localisation threshold (SPEC §9)

/**
 * One document travelling through phases 1–5. Used by the live model, by calibration and by
 * tests, so all three share exactly one code path.
 */
export class DocRun {
  /**
   * @param {object} params merged parameters
   * @param {object} rng per-document RNG (sub-streams are forked from it)
   * @param {number} docId
   * @param {object} agents from createAgents()
   * @param {object|null} doc optional pre-built document (phase 1 then skips generation)
   * @param {'calibration'|'test'} pool receipt templates to draw from (train+val vs test split)
   */
  constructor(params, rng, docId, agents, doc = null, pool = 'test') {
    this.params = params;
    this.rng = rng;
    this.agents = agents;
    this.phase = 0;
    this.ticks = 0;
    this.presetDoc = doc;
    this.ctx = { doc: null, params, rng: rng.fork('agents'), evidence: new EvidenceStore(), tick: 0, docId, pool };
    this.adjudication = null;
    this.systemScores = null;
  }

  get doc() {
    return this.ctx.doc;
  }

  get finished() {
    return this.phase === 5;
  }

  /** Executes one tick and returns the phase that tick belonged to. */
  step(tick = this.ticks) {
    this.ctx.tick = tick;
    this.ticks++;
    switch (this.phase) {
      case 0: return this.phase1();
      case 1: return this.phase2();
      case 2: return this.phase2Done() ? this.phase3() : this.phase2();
      case 3: return this.phase4();
      case 4: return (this.phase = 5);
      default: return this.phase;
    }
  }

  phase1() {
    const { agents, params, rng } = this;
    if (this.presetDoc) {
      this.ctx.doc = this.presetDoc;
    } else {
      // The orchestrator gets the per-document RNG itself (it forks content/forgery/signals).
      const octx = { ...this.ctx, rng };
      agents.orchestrator.step(octx);
      this.ctx.doc = octx.doc;
    }
    // A preset doc may be re-run (tests): clear any previous OCR output.
    for (const w of this.ctx.doc.words) { w.ocrValue = null; w.ocrConf = null; }
    prepareDoc(rng.fork('failures'), params, this.ctx.doc, agents);
    agents.adjudicator.reset();
    return (this.phase = 1);
  }

  /** Vision and OCR agents act in the same tick (parallel in the model). */
  phase2() {
    for (const a of this.agents.ocr) a.step(this.ctx);
    for (const a of this.agents.vision) a.step(this.ctx);
    return (this.phase = 2);
  }

  phase2Done() {
    return this.agents.vision.every((a) => a.done) && this.agents.ocr.every((a) => a.done);
  }

  /** All rule agents check their rule in one tick, after OCR has finished. */
  phase3() {
    for (const a of this.agents.logic) a.step(this.ctx);
    return (this.phase = 3);
  }

  phase4() {
    this.agents.adjudicator.step(this.ctx);
    this.adjudication = this.ctx.adjudication;
    this.systemScores = scoreAllSystems(this.ctx.doc, this.ctx.evidence, this.adjudication, this.params);
    return (this.phase = 4);
  }

  /** Steps until phase 5 and returns this run. */
  runToEnd() {
    while (!this.finished) this.step();
    return this;
  }
}

/** Runs the full pipeline on a given document (used by tests). */
export function runPipeline(doc, params, rng = createRng(0), agents) {
  const p = { ...DEFAULT_PARAMS, ...params };
  return new DocRun(p, rng, doc.id, agents ?? createAgents(p), doc).runToEnd();
}

function initialThresholds() {
  return Object.fromEntries(SYSTEMS.map((s) => [s, 0.5]));
}

function wordIdsAbove(wordScores, t) {
  const out = [];
  for (const [id, s] of wordScores) if (s >= t) out.push(id);
  return out;
}

class Model {
  constructor(params) {
    this.params = { ...DEFAULT_PARAMS, ...params };
    this.rng = createRng(this.params.seed);
    this.testRng = this.rng.fork('test');
    this.agents = createAgents(this.params);
    this.tick = 0;
    this.history = [];
    this.thresholds = initialThresholds();
    this.calibrated = false;
    this.docCount = 0;
    this.run = null;
    this.idleEvidence = new EvidenceStore();
  }

  get phase() { return this.run ? this.run.phase : 0; }
  get doc() { return this.run ? this.run.doc : null; }
  get evidence() { return this.run ? this.run.ctx.evidence : this.idleEvidence; }
  get adjudication() { return this.run ? this.run.adjudication : null; }
  get systemScores() { return this.run ? this.run.systemScores : null; }

  /** Advances ONE tick of the state machine. */
  step() {
    if (!this.run || this.run.finished) {
      const id = this.docCount++;
      this.run = new DocRun(this.params, this.testRng.fork(`doc-${id}`), id, this.agents);
    }
    const phase = this.run.step(this.tick);
    this.tick++;
    if (phase === 4) this.record();
    return phase;
  }

  record() {
    const { run } = this;
    const doc = run.doc;
    const scores = {};
    const flagged = {};
    const wordFlags = {};
    for (const s of SYSTEMS) {
      const r = run.systemScores[s];
      scores[s] = r.docScore;
      flagged[s] = r.docScore >= this.thresholds[s];
      wordFlags[s] = wordIdsAbove(r.wordScores, WORD_FLAG);
    }
    this.history.push({
      docId: doc.id,
      forged: doc.forged,
      forgeryTypes: [...doc.forgeryTypes],
      scores,
      flagged,
      wordTruth: doc.words.filter((w) => w.tampered).map((w) => w.id),
      wordFlags,
      nEvidence: run.ctx.evidence.all().length,
      ticks: run.ticks + 1, // + the phase-5 tick that follows
    });
  }

  /** Steps until the current document reaches phase 5; returns its record. */
  runDocument() {
    do this.step(); while (this.phase !== 5);
    return this.history[this.history.length - 1];
  }

  /**
   * Calibrates every system's threshold to targetRecall on a separate validation batch
   * (RNG fork "validation", receipts from the dataset's train + val templates), and sets
   * params.tReview from inkspection. Does not touch history.
   */
  calibrate() {
    const valRng = this.rng.fork('validation');
    const agents = createAgents(this.params);
    const scores = Object.fromEntries(SYSTEMS.map((s) => [s, []]));
    const labels = [];
    for (let i = 0; i < this.params.validationDocs; i++) {
      const run = new DocRun(this.params, valRng.fork(`doc-${i}`), i, agents, null, 'calibration').runToEnd();
      labels.push(run.doc.forged);
      for (const s of SYSTEMS) scores[s].push(run.systemScores[s].docScore);
    }
    for (const s of SYSTEMS) this.thresholds[s] = thresholdForRecall(scores[s], labels, this.params.targetRecall);
    this.params.tReview = this.thresholds.inkspection;
    this.calibrated = true;
    return { ...this.thresholds };
  }

  /**
   * Calibrates (once) then runs n documents synchronously. onProgress(done, n) is called after
   * every document. Returns summary().
   */
  runBenchmark(n = this.params.nDocuments, onProgress) {
    if (!this.calibrated) this.calibrate();
    for (let i = 0; i < n; i++) {
      this.runDocument();
      onProgress?.(i + 1, n);
    }
    return this.summary();
  }

  /**
   * Metrics over history. Document flags are recomputed from stored scores with the *current*
   * thresholds, so documents run before calibration are judged at the same operating point.
   */
  summary() {
    const h = this.history;
    const labels = h.map((r) => r.forged);
    const out = {};
    for (const s of SYSTEMS) {
      const scores = h.map((r) => r.scores[s]);
      const c = confusion(scores, labels, this.thresholds[s]);
      const words = wordConfusion(h, s);
      const wp = prf(words);
      out[s] = {
        ...prf(c),
        prAuc: prAuc(scores, labels),
        rocAuc: rocAuc(scores, labels),
        ece: ece(scores, labels),
        workload: h.length ? (c.tp + c.fp) / h.length : 0,
        wordPrecision: wp.precision,
        wordRecall: wp.recall,
        wordF1: wp.f1,
      };
    }
    out.evidencePerDoc = mean(h.map((r) => r.nEvidence));
    out.ticksPerDoc = mean(h.map((r) => r.ticks));
    out.catchMatrix = this.catchMatrix();
    return out;
  }

  catchMatrix() {
    const m = {};
    const types = [...new Set(this.history.flatMap((r) => r.forgeryTypes))].sort();
    for (const t of types) {
      const docs = this.history.filter((r) => r.forgeryTypes.includes(t));
      m[t] = {};
      for (const s of SYSTEMS) m[t][s] = docs.filter((r) => r.scores[s] >= this.thresholds[s]).length / docs.length;
    }
    return m;
  }

  /** Per-document history as CSV (one row per document). */
  exportCsv() {
    const head = ['docId', 'forged', 'forgeryTypes', 'nTamperedWords', 'nEvidence', 'ticks',
      ...SYSTEMS.map((s) => `score_${s}`), ...SYSTEMS.map((s) => `flagged_${s}`), ...SYSTEMS.map((s) => `wordTP_${s}`), ...SYSTEMS.map((s) => `wordFlags_${s}`)];
    const rows = this.history.map((r) => {
      const truth = new Set(r.wordTruth);
      return [r.docId, r.forged ? 1 : 0, r.forgeryTypes.join('|'), r.wordTruth.length, r.nEvidence, r.ticks,
        ...SYSTEMS.map((s) => r.scores[s].toFixed(6)),
        ...SYSTEMS.map((s) => (r.scores[s] >= this.thresholds[s] ? 1 : 0)),
        ...SYSTEMS.map((s) => r.wordFlags[s].filter((id) => truth.has(id)).length),
        ...SYSTEMS.map((s) => r.wordFlags[s].length)].join(',');
    });
    return [head.join(','), ...rows].join('\n') + '\n';
  }
}

function mean(v) {
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
}

/** Micro-averaged word-level confusion (all documents; false flags on clean docs count). */
function wordConfusion(history, system) {
  const c = { tp: 0, fp: 0, tn: 0, fn: 0 };
  for (const r of history) {
    const truth = new Set(r.wordTruth);
    const flags = new Set(r.wordFlags[system]);
    for (const id of flags) truth.has(id) ? c.tp++ : c.fp++;
    for (const id of truth) if (!flags.has(id)) c.fn++;
  }
  return c;
}

/**
 * Creates a model. `params` are merged over DEFAULT_PARAMS (the model owns its copy).
 * @returns {Model}
 */
export function createModel(params = {}) {
  return new Model(params);
}
