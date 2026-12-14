// Orchestrator agent (phase 1), the evidence store, and agent construction (SPEC §6).
import { WORLD, lineRow, generateDocument, injectForgery, generateSignals } from '../document.js';
import { VisionAgent, VISION_CHECKS } from './vision.js';
import { OcrAgent } from './ocr.js';
import { LogicAgent, RULES } from './logic.js';
import { AdjudicatorAgent } from './adjudicator.js';

/** Per-document store of evidence items; ids increase from 1 in order of creation. */
export class EvidenceStore {
  constructor() {
    this.items = [];
    this.nextId = 1;
  }

  /** Adds an evidence item and returns it (with its assigned id). */
  add({ source, modality, wordId, score, reason, likelyMisread = false }) {
    const ev = { id: this.nextId++, source, modality, wordId, score, reason, likelyMisread };
    this.items.push(ev);
    return ev;
  }

  all() {
    return this.items;
  }

  forWord(wordId) {
    return this.items.filter((e) => e.wordId === wordId);
  }

  byModality(m) {
    return this.items.filter((e) => e.modality === m);
  }
}

/**
 * Phase-1 agent: generates the document, decides whether it is forged, injects the forgery and
 * the forensic signals. Uses separate RNG forks per sub-step so that, for a given document
 * index, changing e.g. pixelTraceStrength does not change the receipt content or the forgery.
 */
export class OrchestratorAgent {
  constructor({ id = 'orchestrator' } = {}) {
    this.id = id;
    this.failed = false; // never fails (it *is* the pipeline)
    this.x = WORLD.width - 3;
    this.y = WORLD.height - 1;
  }

  /** ctx.rng is the per-document RNG; sets ctx.doc. Finishes in one tick. */
  step(ctx) {
    const { rng, params } = ctx;
    const doc = generateDocument(rng.fork('content'), params, ctx.docId ?? 0, ctx.pool ?? 'test');
    if (rng.fork('forged').chance(params.forgeryRate)) injectForgery(rng.fork('forgery'), params, doc);
    generateSignals(rng.fork('signals'), params, doc);
    ctx.doc = doc;
    return true;
  }
}

/**
 * Builds the fixed agent population: 1 orchestrator, 5 vision agents, 5 logic agents,
 * 1 adjudicator. OCR agents are created per document by prepareDoc (one per line).
 */
export function createAgents(params) {
  return {
    orchestrator: new OrchestratorAgent(),
    vision: VISION_CHECKS.map((check, i) => new VisionAgent({ id: `vision-${check}`, check, lane: i })),
    ocr: [],
    logic: RULES.map((rule, i) => new LogicAgent({ id: `logic-${rule}`, rule, slot: i })),
    adjudicator: new AdjudicatorAgent({ id: 'adjudicator' }),
  };
}

/**
 * Prepares the agents for a new document: resets per-document state, creates one OCR agent per
 * receipt line, and applies agentFailureRate (each agent independently; the adjudicator and
 * orchestrator never fail — graceful degradation means the pipeline still produces a verdict).
 */
export function prepareDoc(rng, params, doc, agents) {
  agents.ocr = [];
  for (let line = 0; line < doc.lines; line++) {
    agents.ocr.push(new OcrAgent({ id: `ocr-${line}`, lineId: line, x: 0, y: lineRow(line) }));
  }
  const p = params.agentFailureRate;
  for (const a of [...agents.vision, ...agents.ocr, ...agents.logic]) {
    a.reset?.();
    a.failed = p > 0 && rng.chance(p);
  }
  agents.adjudicator.failed = false;
  return agents;
}
