// World view: the receipt as thermal paper on the drawing well, heatmap layers, moving agents,
// evidence marks. Inspection Sheet world (DESIGN.md): flat paper with a hairline edge; a word that
// carries evidence sits in a hairline measured box; a word the adjudicator flags gets a tangerine
// fault box, and its numbered delta leads its row of marks in the margin (the same number leads
// its finding in the audit report).
import { fitCanvas, clamp, prefersReducedMotion } from './util.js';
import {
  MODALITY_STYLE, VISION_CHECKS, tierStyle, drawMarker, INK, INK_MUTED, FONT_UI, FONT_MONO,
  RECEIPT, ON_STRONG, FAULT, FAULT_INK, AXIS, rgba,
} from './theme.js';

// SPEC §4: WORLD lives in document.js, which the UI may not import. Mirror it here.
export const WORLD = { width: 40, height: 50 };

// The canvas is width-limited at every desktop size, so these two side bands decide how big the
// paper (and its words) can be. Sized to what they hold, not more.
const GUTTER = 2.5;  // cells left of the paper: OCR agent markers (centred 1.5 cells in)
const MARGIN = 12;   // cells right of the paper: a delta + up to 7 evidence markers, then "+n"
const HEADER_ROWS = 5;
const MARK_STEP = 1.15; // cells between evidence markers in the margin
const { paper: PAPER, paperEdge: PAPER_EDGE, thermalInk: THERMAL_INK } = RECEIPT;
const LEFT_KINDS = new Set(['item-label', 'label', 'vendor', 'date']);

const visionCheckOf = (a) => a.check ?? a.checkType ?? a.type ?? a.kind ?? '';
const ruleOf = (a, i) => a.rule ?? a.ruleName ?? a.name ?? `R${i + 1}`;
const isDone = (a) => a.done ?? a.finished ?? a.complete ?? null;
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeArrive = (t) => 1 - 2 ** (-10 * t); // exponential, no overshoot
const LOCK_DUR = 420;     // one fault box closing onto its word
const LOCK_STAGGER = 140; // gap between findings, in report order (capped at 4)

export function modalityOf(ev) {
  if (ev.modality) return ev.modality;
  const s = String(ev.source || '');
  if (s.startsWith('vision')) return 'vision';
  if (s.startsWith('semantic')) return 'semantic';
  return 'typography';
}

export function evidenceList(model) {
  const ev = model?.evidence;
  if (!ev) return [];
  if (typeof ev.all === 'function') return ev.all();
  return Array.isArray(ev) ? ev : [];
}

export function wordScoreOf(adjudication, wordId) {
  const ws = adjudication?.wordScores;
  if (!ws) return null;
  const r = typeof ws.get === 'function' ? ws.get(wordId) : ws[wordId];
  if (r == null) return null;
  return typeof r === 'number' ? r : r.p ?? null;
}

/** The adjudication belongs to the doc on screen only from phase 4 on (earlier it is the previous doc's). */
export function currentAdjudication(model) {
  return model && model.adjudication && model.phase >= 4 ? model.adjudication : null;
}

/** Word ids the adjudicator's report flags, in report order (finding n = delta n). */
export function flaggedWordIds(adjudication) {
  const lines = Array.isArray(adjudication?.report) ? adjudication.report : [];
  return lines.map((line) => {
    const mm = /#(\d+)/.exec(line);
    return mm ? Number(mm[1]) : null;
  }).filter((id) => id != null);
}

export class ReceiptView {
  constructor(canvas) {
    this.canvas = canvas;
    this.model = null;
    this.layer = 'suspicion';
    this.showGroundTruth = false;
    this.highlightWordId = null;
    this.tweenMs = 320;
    this.geom = null;
    this._docKey = null;
    this._prev = new Map();
    this._curr = new Map();
    this._tickAt = 0;
    this._evSeen = new Map();
    this._stampAt = 0;
    this._hadStamp = false;
  }

  setModel(model) {
    this.model = model;
    this._docKey = null;
    this._evSeen.clear();
    this._prev.clear();
    this._curr.clear();
    this._hadStamp = false;
  }

  /** Call after every model.step(): snapshots agent positions for interpolation. */
  onTick(now = performance.now()) {
    const m = this.model;
    if (!m) return;
    const key = m.doc ? m.doc.id : null;
    const newDoc = key !== this._docKey;
    this._docKey = key;
    if (newDoc) {
      this._evSeen.clear();
      this._hadStamp = false;
      this._lockAt = null;
    }
    const next = new Map();
    (m.agents?.vision || []).forEach((a, i) => next.set(i, { x: a.x, y: a.y }));
    this._prev = newDoc ? next : this._curr;
    this._curr = next;
    this._tickAt = now;
  }

  /** Milliseconds from the verdict until the stamp lands (the lock-on runs first). Side panels sync to it. */
  verdictDelay(adj) {
    if (!adj || prefersReducedMotion()) return 0;
    const n = Math.min(flaggedWordIds(adj).length, 4);
    return n ? LOCK_DUR + (n - 1) * LOCK_STAGGER : 0;
  }

  /** True while a tween (agent move, evidence link, stamp) is still running. */
  animating(now = performance.now()) {
    if (prefersReducedMotion()) return false;
    if (now - this._tickAt < this.tweenMs) return true;
    for (const t of this._evSeen.values()) if (now - t < 500) return true;
    if (this._lockAt != null && now - this._lockAt < this._lockMs + 40) return true;
    return this._hadStamp && now - this._stampAt < 460;
  }

  _layout(w, h, doc) {
    let minY = WORLD.height - 3;
    if (doc) for (const wd of doc.words) minY = Math.min(minY, wd.y);
    else minY = WORLD.height - 3 - 2 * 13;
    const topRow = WORLD.height - 1 + HEADER_ROWS; // blank paper above line 0 holds the tier stamp
    const bottomRow = minY - 4; // room for logic-agent badges + torn edge
    const rows = topRow - bottomRow + 1;
    const cols = GUTTER + WORLD.width + MARGIN;
    const cell = Math.max(4, Math.min(w / cols, (h - 8) / rows));
    const ox = Math.round((w - cols * cell) / 2);
    const oy = Math.round((h - rows * cell) / 2);
    return {
      cell, ox, oy, rows, topRow, bottomRow,
      px: (x) => ox + (GUTTER + x) * cell,
      py: (y) => oy + (topRow - y) * cell,
      paperX: ox + GUTTER * cell,
      paperW: WORLD.width * cell,
      paperY: oy,
      paperH: rows * cell,
    };
  }

  draw(now = performance.now()) {
    const { ctx, w, h } = fitCanvas(this.canvas);
    const m = this.model;
    const doc = m?.doc || null;
    const g = this._layout(w, h, doc);
    this.geom = g;
    const reduced = prefersReducedMotion();

    this._drawPaper(ctx, g);
    if (!doc) {
      ctx.fillStyle = INK_MUTED;
      ctx.font = `500 ${Math.round(g.cell * 1.3)}px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(m ? 'Press Play to print a receipt' : 'Press New receipt to start', g.paperX + g.paperW / 2, g.paperY + g.paperH / 2);
      return;
    }

    const evidence = evidenceList(m);
    for (const ev of evidence) if (!this._evSeen.has(ev.id)) this._evSeen.set(ev.id, reduced ? 0 : now);
    const evByWord = new Map();
    for (const ev of evidence) {
      if (!evByWord.has(ev.wordId)) evByWord.set(ev.wordId, []);
      evByWord.get(ev.wordId).push(ev);
    }
    const adj = currentAdjudication(m);
    const flagged = adj ? flaggedWordIds(adj) : [];
    // Convergence lock-on: once per verdict, the fault boxes close onto the flagged words in
    // report order, then the stamp presses. Sequence length depends on the number of findings.
    if (!adj) this._lockAt = null;
    else if (this._lockAt == null) {
      this._lockAt = reduced ? -1e9 : now;
      this._lockMs = flagged.length ? LOCK_DUR + (Math.min(flagged.length, 4) - 1) * LOCK_STAGGER : 0;
    }

    this._drawHeatmap(ctx, g, doc, evByWord);
    this._drawScanBand(ctx, g, now);
    this._drawWords(ctx, g, doc, evByWord, flagged, now);
    this._drawEvidence(ctx, g, doc, evByWord, now, reduced, flagged);
    this._drawOcrAgents(ctx, g, doc);
    this._drawVisionAgents(ctx, g, now, reduced);
    this._drawLogicAgents(ctx, g, evidence);
    this._drawStamp(ctx, g, now, reduced);
  }

  // Flat paper: thermal white with a hairline edge and a torn bottom. No shadow, no curl.
  _drawPaper(ctx, g) {
    const { paperX: x, paperY: y, paperW: w, paperH: h, cell } = g;
    const tooth = Math.max(4, cell * 0.7);
    const path = new Path2D();
    path.moveTo(x, y);
    path.lineTo(x + w, y);
    path.lineTo(x + w, y + h - tooth);
    const n = Math.round(w / (tooth * 1.6));
    for (let i = n; i >= 0; i--) {
      const tx = x + (w * i) / n;
      path.lineTo(tx, y + h - (i % 2 ? 0 : tooth));
    }
    path.lineTo(x, y);
    path.closePath();
    ctx.fillStyle = PAPER;
    ctx.fill(path);
    ctx.strokeStyle = PAPER_EDGE;
    ctx.lineWidth = 1;
    ctx.stroke(path);
    this._paperPath = path;
  }

  _drawHeatmap(ctx, g, doc, evByWord) {
    const layer = this.layer;
    if (!layer || layer === 'none') return;
    ctx.save();
    if (this._paperPath) ctx.clip(this._paperPath);
    const c = g.cell;
    if (layer === 'suspicion') {
      const adj = currentAdjudication(this.model);
      for (const wd of doc.words) {
        let p = adj ? wordScoreOf(adj, wd.id) : null;
        if (p == null) {
          const evs = evByWord.get(wd.id);
          p = evs ? Math.max(...evs.map((e) => e.score)) * 0.55 : 0;
        }
        if (p <= 0.01) continue;
        ctx.fillStyle = rgba(RECEIPT.suspicionRgb, (0.05 + 0.35 * p).toFixed(3));
        ctx.fillRect(g.px(wd.x) - c * 0.3, g.py(wd.y) - c * 0.15, (wd.w + 0.6) * c, c * 1.3);
      }
    } else {
      const key = layer === 'grid' ? 'grid' : layer;
      const arr = doc.patches?.[key];
      if (arr) {
        for (let y = Math.max(0, g.bottomRow); y <= Math.min(g.topRow, WORLD.height - 1); y++) {
          for (let x = 0; x < WORLD.width; x++) {
            const v = arr[y * WORLD.width + x];
            const a = clamp((v - 1) / 4, 0, 1);
            if (a <= 0.02) continue;
            ctx.fillStyle = rgba(RECEIPT.patchRgb, (a * 0.5).toFixed(3));
            ctx.fillRect(g.px(x), g.py(y), c + 0.5, c + 0.5);
          }
        }
      }
      const wo = doc.patches?.whiteout;
      if (wo && layer === 'ela') {
        ctx.fillStyle = RECEIPT.whiteout;
        for (let i = 0; i < wo.length; i++) {
          if (!wo[i]) continue;
          const x = i % WORLD.width;
          const y = Math.floor(i / WORLD.width);
          ctx.fillRect(g.px(x), g.py(y), c, c);
        }
      }
    }
    ctx.restore();
  }

  _visionPositions(now, reduced) {
    const t = reduced ? 1 : clamp((now - this._tickAt) / this.tweenMs, 0, 1);
    const e = easeOut(t);
    const out = [];
    const agents = this.model.agents?.vision || [];
    agents.forEach((a, i) => {
      const cur = this._curr.get(i) || { x: a.x, y: a.y };
      const prev = this._prev.get(i) || cur;
      const valid = (p) => p && Number.isFinite(p.y);
      let y;
      if (valid(cur) && valid(prev)) y = prev.y + (cur.y - prev.y) * e;
      else if (valid(cur)) y = cur.y;
      else y = WORLD.height - 3;
      const x = Number.isFinite(cur.x) ? cur.x : 3 + i * 8;
      out.push({ agent: a, x, y });
    });
    return out;
  }

  // The sweep: a carbon band (the running state) across the line being scanned.
  _drawScanBand(ctx, g, now) {
    const m = this.model;
    if (m.phase !== 2 && !(m.phase === 1 && m.agents?.vision?.some((a) => Number.isFinite(a.y)))) return;
    const pos = this._visionPositions(now, prefersReducedMotion()).filter((p) => !p.agent.failed);
    if (!pos.length) return;
    const y = Math.min(...pos.map((p) => p.y));
    const top = g.py(y) - g.cell * 0.3;
    const hgt = g.cell * 1.6;
    ctx.save();
    if (this._paperPath) ctx.clip(this._paperPath);
    ctx.fillStyle = rgba(RECEIPT.scanRgb, 0.08);
    ctx.fillRect(g.paperX, top, g.paperW, hgt);
    ctx.strokeStyle = rgba(RECEIPT.scanRgb, 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(g.paperX, Math.round(top + hgt) + 0.5);
    ctx.lineTo(g.paperX + g.paperW, Math.round(top + hgt) + 0.5);
    ctx.stroke();
    ctx.restore();
  }

  /** Screen box of a word: [x, y, w, h], padded by `pad` cells. */
  _wordBox(g, wd, pad = 0.35) {
    const c = g.cell;
    const x = g.px(wd.x);
    const y = g.py(wd.y) + c / 2;
    return [x - c * pad, y - c * (0.5 + pad * 0.6), wd.w * c + c * pad * 2, c * (1 + pad * 1.2)];
  }

  _wordFont(c) { return `600 ${Math.max(8, c * 1.12).toFixed(1)}px ${FONT_MONO}`; }

  _drawWords(ctx, g, doc, evByWord, flagged, now = performance.now()) {
    const c = g.cell;
    const flagNo = new Map(flagged.map((id, i) => [id, i + 1]));
    for (const wd of doc.words) {
      const x = g.px(wd.x);
      const y = g.py(wd.y) + c / 2;
      const boxW = wd.w * c;
      const [bx, by, bw, bh] = this._wordBox(g, wd);
      if (this.highlightWordId === wd.id) {
        ctx.fillStyle = RECEIPT.highlight;
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, bw, bh);
      } else if (flagNo.has(wd.id)) {
        // The adjudicator's fault box: square, 1.5px tangerine. On arrival it closes in from a
        // looser frame onto the word (exponential ease-out) while a tangerine wash fades behind it.
        const k = Math.min(flagNo.get(wd.id), 4) - 1;
        const t = this._lockAt == null || prefersReducedMotion() ? 1 : clamp((now - this._lockAt - k * LOCK_STAGGER) / LOCK_DUR, 0, 1);
        const e = easeArrive(t);      // fade and weight
        const travel = easeOut(t);    // the frame closing in: slower, so the movement reads
        if (t > 0 && t < 1) {
          ctx.save();
          ctx.globalAlpha = 0.55 * (1 - e);
          ctx.fillStyle = FAULT;
          ctx.fillRect(bx, by, bw, bh);
          ctx.restore();
        }
        const pad = (1 - travel) * c * 2.2;
        ctx.save();
        ctx.globalAlpha = t === 0 ? 0 : 0.25 + 0.75 * e;
        ctx.strokeStyle = FAULT;
        ctx.lineWidth = Math.max(1.5, c * 0.13) * (1 + (1 - travel));
        ctx.strokeRect(Math.round(bx - pad) + 0.5, Math.round(by - pad) + 0.5, Math.round(bw + 2 * pad), Math.round(bh + 2 * pad));
        ctx.restore();
      } else if (evByWord.has(wd.id)) {
        // Measured box: this word carries evidence.
        ctx.strokeStyle = RECEIPT.measure;
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(bx) + 0.5, Math.round(by) + 0.5, Math.round(bw), Math.round(bh));
      }
      ctx.font = this._wordFont(c);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = THERMAL_INK;
      const text = String(wd.text ?? '');
      const natural = ctx.measureText(text).width;
      const tx = LEFT_KINDS.has(wd.kind) ? x : x + Math.max(0, boxW - natural);
      ctx.fillText(text, tx, y, Math.max(boxW, c * 2));
      if (this.showGroundTruth && wd.tampered) this._drawTruth(ctx, g, wd, doc);
    }
  }

  /** Revision delta: tangerine triangle with the finding number, centred at (cx, cy). */
  _drawDelta(ctx, cx, cy, c, n) {
    const w = Math.max(18, c * 1.55);
    const h = w * 25 / 28;
    const left = cx - w / 2;
    const base = cy + h / 2;
    ctx.fillStyle = FAULT;
    ctx.beginPath();
    ctx.moveTo(left + w / 2, base - h);
    ctx.lineTo(left + w, base);
    ctx.lineTo(left, base);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = `700 ${Math.max(10, w * 0.46).toFixed(1)}px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(String(n), left + w / 2, base - h * 0.1);
  }

  /** Ground truth: a dashed tangerine box and the word FORGED at receipt-word size. */
  _drawTruth(ctx, g, wd, doc) {
    const c = g.cell;
    const [bx, by, bw, bh] = this._wordBox(g, wd, 0.55);
    ctx.save();
    ctx.strokeStyle = FAULT;
    ctx.lineWidth = Math.max(2, c * 0.16);
    ctx.setLineDash([c * 0.45, c * 0.25]);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.setLineDash([]);
    ctx.font = `700 ${Math.max(11, c * 1.12).toFixed(1)}px ${FONT_MONO}`; // at receipt-word size
    ctx.fillStyle = FAULT_INK;
    ctx.textBaseline = 'middle';
    const label = 'FORGED';
    const lw = ctx.measureText(label).width;
    // Left of the word when the line has room there, else in the blank row above the box.
    const leftNeighbour = doc.words.some((o) => o !== wd && o.y === wd.y && o.x < wd.x && g.px(o.x + o.w) > bx - lw - c);
    if (!leftNeighbour && bx - lw - c * 0.4 > g.paperX + c * 0.3) {
      ctx.textAlign = 'right';
      ctx.fillText(label, bx - c * 0.4, by + bh / 2);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(label, bx, by - c * 0.55);
    }
    ctx.restore();
  }

  // Evidence marks sit in the right margin on the word's own row, in the modality's colour and
  // shape (hollow = likely misread). One hairline leader joins word and marks: straight when the
  // word is the last on its line, otherwise routed along the blank row below, so it never crosses
  // another word.
  _drawEvidence(ctx, g, doc, evByWord, now, reduced, flagged = []) {
    const c = g.cell;
    const flagNo = new Map(flagged.map((id, i) => [id, i + 1]));
    const wordsById = new Map(doc.words.map((wd) => [wd.id, wd]));
    const baseX = g.paperX + g.paperW + c * 1.6;
    const maxDots = (MARGIN - 2) / MARK_STEP; // slots in the margin row
    this._dotHits = [];
    // Words on one line share the margin row: each word gets its own run of slots.
    const byLine = new Map();
    for (const wordId of evByWord.keys()) {
      const wd = wordsById.get(wordId);
      if (!wd) continue;
      if (!byLine.has(wd.y)) byLine.set(wd.y, []);
      byLine.get(wd.y).push(wd);
    }
    for (const [lineY, words] of byLine) {
      // The last word on the line takes the slots nearest the paper (its leader runs straight);
      // words to its left take later slots, reached along the blank row below.
      words.sort((a, b) => b.x - a.x);
      let slot = 0;
      const sy = g.py(lineY) + c / 2;
      const lineWords = doc.words.filter((o) => o.y === lineY);
      for (const wd of words) {
        const evs = evByWord.get(wd.id);
        const n = flagNo.get(wd.id);
        const leadX = baseX + slot * c * MARK_STEP - c * 0.75; // where this word's leader ends
        if (n) {
          // A flagged word's margin row is led by its numbered delta.
          this._drawDelta(ctx, baseX + slot * c * MARK_STEP + c * 0.15, sy, c, n);
          slot += 1.3;
        }
        const room = Math.max(0, Math.floor(maxDots - slot));
        const shown = evs.slice(0, room);
        const firstX = baseX + slot * c * MARK_STEP;
        const born = Math.min(...evs.map((ev) => this._evSeen.get(ev.id) || 0));
        const t = reduced ? 1 : clamp((now - born) / 450, 0, 1);
        const e = easeOut(t);
        // leader
        const [bx, by, bw, bh] = this._wordBox(g, wd);
        const sx = bx + bw;
        const blocked = lineWords.some((o) => o.x > wd.x);
        ctx.save();
        ctx.strokeStyle = RECEIPT.measure;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const endX = leadX;
        if (blocked) {
          const gy = Math.round(by + bh + c * 0.32) + 0.5;
          ctx.moveTo(sx, Math.round(by + bh) + 0.5);
          ctx.lineTo(sx, gy);
          ctx.lineTo(sx + (endX - sx) * e, gy);
          if (e > 0.98) { ctx.lineTo(endX, sy); }
        } else {
          ctx.moveTo(sx, Math.round(sy) + 0.5);
          ctx.lineTo(sx + (endX - sx) * e, Math.round(sy) + 0.5);
        }
        ctx.stroke();
        ctx.restore();
        shown.forEach((ev, k) => {
          const st = MODALITY_STYLE[modalityOf(ev)] || MODALITY_STYLE.vision;
          const bornK = this._evSeen.get(ev.id) || 0;
          const tk = reduced ? 1 : clamp((now - bornK) / 450, 0, 1);
          if (tk <= 0.3) return;
          const dx = firstX + k * c * MARK_STEP;
          const r = c * 0.48 * easeArrive(clamp((tk - 0.3) / 0.7, 0, 1)) * (0.75 + 0.25 * ev.score);
          ctx.fillStyle = ev.likelyMisread ? PAPER : st.color;
          ctx.strokeStyle = st.color;
          ctx.lineWidth = 1.75;
          drawMarker(ctx, st.shape, dx, sy, r, { fill: true, stroke: true });
          this._dotHits.push({ x: dx, y: sy, r: c * 0.6, ev });
        });
        slot += shown.length;
        if (evs.length > shown.length) {
          ctx.fillStyle = INK_MUTED;
          ctx.font = `600 ${Math.max(10, c * 0.85).toFixed(1)}px ${FONT_MONO}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(`+${evs.length - shown.length}`, baseX + slot * c * MARK_STEP - c * 0.4, sy);
          slot = maxDots;
        }
        slot += 0.6; // a gap between two words' marks on one row
      }
    }
  }

  _drawOcrAgents(ctx, g, doc) {
    const m = this.model;
    const agents = m.agents?.ocr || [];
    const c = g.cell;
    const x = g.ox + c * 1.5;
    for (const a of agents) {
      let y = a.y;
      if (!Number.isFinite(y)) {
        const line = doc.words.find((wd) => wd.lineId === (a.lineId ?? a.line));
        if (!line) continue;
        y = line.y;
      }
      const cy = g.py(y) + c / 2;
      const words = doc.words.filter((wd) => wd.y === y);
      const read = words.length && words.some((wd) => wd.ocrValue != null);
      const s = c * 0.42;
      ctx.lineWidth = 1.5;
      if (a.failed) {
        ctx.fillStyle = RECEIPT.failedFill;
        ctx.strokeStyle = RECEIPT.failedStroke;
        ctx.fillRect(x - s, cy - s, 2 * s, 2 * s);
        ctx.strokeRect(x - s, cy - s, 2 * s, 2 * s);
        ctx.beginPath();
        ctx.moveTo(x - s, cy - s); ctx.lineTo(x + s, cy + s);
        ctx.moveTo(x + s, cy - s); ctx.lineTo(x - s, cy + s);
        ctx.stroke();
      } else {
        ctx.strokeStyle = MODALITY_STYLE.typography.color;
        ctx.fillStyle = read ? MODALITY_STYLE.typography.color : PAPER;
        ctx.fillRect(x - s, cy - s, 2 * s, 2 * s);
        ctx.strokeRect(x - s, cy - s, 2 * s, 2 * s);
      }
    }
  }

  _drawVisionAgents(ctx, g, now, reduced) {
    const c = g.cell;
    const pos = this._visionPositions(now, reduced);
    const r = c * 0.5;
    if (this.model.phase >= 3) return; // all vision agents have finished this document
    // Chips ride in the blank row just above the line they are scanning (lines are 2 rows apart).
    // A one-cell disc fits that lane exactly, so it never covers the words of either line.
    pos.forEach(({ agent, x, y }) => {
      const cx = g.px(x) + c / 2;
      const cy = g.py(y + 1) + c / 2;
      const info = VISION_CHECKS[visionCheckOf(agent)] || { letter: '?' };
      ctx.lineWidth = 1.5;
      if (agent.failed) {
        ctx.fillStyle = RECEIPT.failedFill;
        ctx.strokeStyle = RECEIPT.failedStroke;
      } else {
        ctx.fillStyle = MODALITY_STYLE.vision.color;
        ctx.strokeStyle = ON_STRONG;
      }
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = agent.failed ? INK_MUTED : ON_STRONG;
      ctx.font = `700 ${Math.max(10, c * 0.78).toFixed(1)}px ${FONT_MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(info.letter, cx, cy + 0.5);
      if (agent.failed) {
        ctx.strokeStyle = INK_MUTED;
        ctx.beginPath();
        ctx.moveTo(cx - r, cy + r);
        ctx.lineTo(cx + r, cy - r);
        ctx.stroke();
      }
    });
  }

  // Logic agents: pills below the receipt. A rule that fired on a credible reading fills; one whose
  // every fire rests on a likely OCR misread stays hollow and dashed, marked "?", like its evidence.
  _drawLogicAgents(ctx, g, evidence) {
    const m = this.model;
    const agents = m.agents?.logic || [];
    if (!agents.length) return;
    const c = g.cell;
    const y = g.py(g.bottomRow + 2) + c / 2;
    const fires = new Map();
    for (const e of evidence) {
      const s = String(e.source);
      if (!s.startsWith('semantic')) continue;
      const rule = s.replace('semantic-', '');
      const f = fires.get(rule) || { n: 0, doubtful: 0 };
      f.n++;
      if (e.likelyMisread) f.doubtful++;
      fires.set(rule, f);
    }
    const sem = MODALITY_STYLE.semantic.color;
    const bw = c * 3.6;
    const gap = c * 0.8;
    const total = agents.length * bw + (agents.length - 1) * gap;
    let x = g.paperX + (g.paperW - total) / 2;
    ctx.font = `700 ${Math.max(11, c * 0.85).toFixed(1)}px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    agents.forEach((a, i) => {
      const rule = ruleOf(a, i);
      const done = isDone(a);
      const evaluated = m.phase >= 4 || done === true;
      const fire = fires.get(rule);
      let fill = PAPER, stroke = AXIS, text = INK_MUTED, mark = '', dash = [];
      if (a.failed) {
        fill = RECEIPT.offFill; stroke = RECEIPT.failedStroke; mark = ' off';
      } else if (fire && fire.doubtful === fire.n) {
        stroke = sem; text = sem; mark = ' ?'; dash = [c * 0.3, c * 0.2];
      } else if (fire) {
        fill = sem; stroke = sem; text = ON_STRONG; mark = ' !';
      } else if (evaluated) {
        stroke = sem; text = sem; mark = ' ok';
      } else if (m.phase === 3) {
        stroke = INK;
      }
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y - c * 0.75, bw, c * 1.5, c * 0.75) : ctx.rect(x, y - c * 0.75, bw, c * 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = text;
      ctx.fillText(rule + mark, x + bw / 2, y + 0.5, bw - 4);
      x += bw + gap;
    });
  }

  // The verdict stamp: a square status block (tier wash, tier-ink border and word, mono score),
  // pressed onto the blank head of the receipt once, 420ms, exponential ease-out. Never tilted.
  _drawStamp(ctx, g, now, reduced) {
    const m = this.model;
    const adj = currentAdjudication(m);
    if (!adj) { this._hadStamp = false; return; }
    if (!this._hadStamp) {
      this._hadStamp = true;
      this._stampAt = reduced ? 0 : now + (this._lockMs || 0);
    }
    if (!reduced && now < this._stampAt) return; // the stamp waits for the lock-on to finish
    const st = tierStyle(adj.tier);
    if (!st) return;
    const t = reduced ? 1 : clamp((now - this._stampAt) / 420, 0, 1);
    const scale = 1.25 - 0.25 * easeArrive(t);
    const c = g.cell;
    const cx = g.paperX + g.paperW * 0.5;
    const cy = g.py(WORLD.height + 2) + c * 0.5;
    ctx.save();
    ctx.globalAlpha = 0.2 + 0.8 * easeArrive(t);
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.font = `800 ${Math.max(12, c * 1.9).toFixed(1)}px ${FONT_UI}`;
    const label = st.label;
    const tw = ctx.measureText(label).width;
    const score = adj.docScore != null ? `SCORE ${adj.docScore.toFixed(2)}` : '';
    const bw = tw + c * 2.4;
    const bh = c * 4;
    ctx.fillStyle = st.fill;
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.strokeStyle = st.color;
    ctx.lineWidth = Math.max(2, c * 0.18);
    ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
    ctx.fillStyle = st.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, -c * 0.6);
    ctx.font = `700 ${Math.max(10, c * 0.9).toFixed(1)}px ${FONT_MONO}`;
    ctx.fillText(score, 0, c * 1.1);
    ctx.restore();
  }

  /** Hit test in CSS px → { word } | { evidence } | null */
  hitTest(px, py) {
    const g = this.geom;
    const doc = this.model?.doc;
    if (!g || !doc) return null;
    for (const d of this._dotHits || []) {
      if (Math.hypot(px - d.x, py - d.y) <= d.r) return { evidence: d.ev };
    }
    const c = g.cell;
    for (const wd of doc.words) {
      const x = g.px(wd.x) - c * 0.4;
      const y = g.py(wd.y) - c * 0.3;
      if (px >= x && px <= x + (wd.w + 0.8) * c && py >= y && py <= y + c * 1.6) return { word: wd };
    }
    return null;
  }
}
