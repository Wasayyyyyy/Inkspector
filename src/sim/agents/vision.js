// Vision forensic agents (phase 2a): walk the receipt line by line and report pixel anomalies.
import { lineRow } from '../document.js';
import { robustStats } from '../stats.js';

export const VISION_CHECKS = Object.freeze(['ela', 'noise', 'jpeg-grid', 'copy-move', 'whiteout']);

/** Which word.pix field each continuous check reads. */
const FIELD = { ela: 'ela', noise: 'noise', 'jpeg-grid': 'grid' };
const LABEL = { ela: 'Error-level response', noise: 'Noise residual', 'jpeg-grid': 'JPEG grid misalignment' };
const SD_FLOOR = 0.5;

// Doc-wide reference statistics, computed once per document and check (WeakMap keeps the
// module pure: entries vanish with the document).
const docStatsCache = new WeakMap();

function docStats(doc, field) {
  let entry = docStatsCache.get(doc);
  if (!entry) docStatsCache.set(doc, (entry = {}));
  if (!entry[field]) entry[field] = robustStats(doc.words.map((w) => w.pix[field]), SD_FLOOR);
  return entry[field];
}

/**
 * Reference distribution for a line: the line's own median / MAD-sd when it has ≥ 3 words,
 * otherwise doc-wide (receipt lines hold 1–2 words, so in practice this is doc-wide).
 */
function referenceStats(doc, lineWords, field) {
  if (lineWords.length >= 3) return robustStats(lineWords.map((w) => w.pix[field]), SD_FLOOR);
  return docStats(doc, field);
}

export class VisionAgent {
  constructor({ id, check, lane = 0 }) {
    this.id = id;
    this.check = check;
    this.lane = lane;
    this.failed = false;
    this.reset();
  }

  /** Resets per-document state (called by prepareDoc). */
  reset() {
    this.line = 0;
    this.done = false;
    this.x = 3 + this.lane * 8;
    this.y = lineRow(0);
  }

  /** Moves to the next line and inspects its words. Returns true after the last line. */
  step(ctx) {
    if (this.done) return true;
    if (this.failed) return (this.done = true);
    const { doc } = ctx;
    this.y = lineRow(this.line);
    const lineWords = doc.words.filter((w) => w.lineId === this.line);
    for (const w of lineWords) this.inspect(ctx, doc, lineWords, w);
    this.line++;
    if (this.line >= doc.lines) this.done = true;
    return this.done;
  }

  inspect(ctx, doc, lineWords, w) {
    const { params, evidence } = ctx;
    const source = `vision-${this.check}`;
    if (this.check === 'copy-move') {
      // Small-token filter: short tokens repeat naturally on a receipt.
      if (w.pix.copymove && w.text.length > 2) {
        evidence.add({ source, modality: 'vision', wordId: w.id, score: 0.8, reason: 'region appears copied from elsewhere on the page (copy-move)' });
      }
      return;
    }
    if (this.check === 'whiteout') {
      if (w.pix.whiteout) {
        evidence.add({ source, modality: 'vision', wordId: w.id, score: 0.9, reason: 'digital whiteout detected under the text' });
      }
      return;
    }
    const field = FIELD[this.check];
    const ref = referenceStats(doc, lineWords, field);
    const z = (w.pix[field] - ref.median) / ref.sd;
    const t = params.visionZThreshold;
    if (z > t) {
      const score = Math.min(1, 0.5 + (z - t) / 4);
      evidence.add({ source, modality: 'vision', wordId: w.id, score, reason: `${LABEL[this.check]} z=${z.toFixed(1)} above threshold ${t}` });
    }
  }
}
