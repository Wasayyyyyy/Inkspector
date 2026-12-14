// Entry point of the browser UI. Wires the simulation core (SPEC §9) to the page.
import { $, el, nextFrame, downloadText, fmtNum } from './util.js';
import { SYSTEM_ORDER, PHASE_NAMES, MODALITY_STYLE, tierStyle, markerSvg, applyThemeVars, deltaSvg, tierIconSvg } from './theme.js';
import { ReceiptView, evidenceList, currentAdjudication, wordScoreOf, modalityOf, flaggedWordIds } from './receipt-view.js';

const MODALITY_ORDER = ['vision', 'typography', 'semantic'];
const MODALITY_SHORT = { vision: 'Pixel', typography: 'Type', semantic: 'Rule' };
const SHAPE_R = { circle: 4.6, square: 4.1, triangle: 4.8 };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Same shape + colour as the evidence markers on the receipt, so the report and canvas read as one. */
function modalityIcon(mod, hollow = false) {
  const s = MODALITY_STYLE[mod];
  let svg = markerSvg(s.shape, 6, 6.5, SHAPE_R[s.shape] ?? 4.5, hollow ? 'none' : s.color);
  if (hollow) svg = svg.replace('fill="none"', `fill="none" stroke="${s.color}" stroke-width="1.5"`);
  return `<svg class="mod-icon" width="12" height="13" viewBox="0 0 12 13" aria-hidden="true">${svg}</svg>`;
}

/** A modality chip; doubtful (every item a likely misread) draws hollow with a dashed border. */
function modalityChip(mod, doubtful = false) {
  return `<span class="mod-chip${doubtful ? ' doubtful' : ''}" style="--mod:${MODALITY_STYLE[mod].color}"`
    + `${doubtful ? ' title="Every item is a likely OCR misread"' : ''}>${modalityIcon(mod, doubtful)}${MODALITY_SHORT[mod]}</span>`;
}
import { buildParamPanel, createControl } from './controls.js';
import { renderLivePlots, renderLegend } from './live-plots.js';
import { initExperimentsTab } from './experiments-tab.js';
import { Inspector } from './inspector.js';

const SPEEDS = [0.5, 1, 2, 4, 6, 10, 15, 25, 40, Infinity];
const speedLabel = (s) => (s === Infinity ? 'max speed' : `${s} tick${s === 1 ? '' : 's'}/s`);
const DEFAULT_LAYERS = ['none', 'ela', 'noise', 'grid', 'suspicion'];

/** Real receipt templates (Find it again! / SROIE), built by scripts/import-findit.mjs. */
const RECEIPTS_URL = new URL('../../data/receipts.json', import.meta.url);

async function loadCore() {
  const [modelMod, paramsMod, expMod, docMod, receipts] = await Promise.all([
    import('../sim/model.js'),
    import('../sim/params.js'),
    import('../sim/experiments.js'),
    import('../sim/document.js'),
    fetch(RECEIPTS_URL).then((r) => {
      if (!r.ok) throw new Error(`data/receipts.json not found (HTTP ${r.status}): run node scripts/import-findit.mjs`);
      return r.json();
    }),
  ]);
  // The core reads no files: hand it the templates before any model is created.
  const receiptInfo = docMod.setReceiptData(receipts);
  let systems = SYSTEM_ORDER;
  try {
    const b = await import('../sim/baselines.js');
    if (Array.isArray(b.SYSTEMS) && b.SYSTEMS.length) systems = b.SYSTEMS;
  } catch { /* optional: fall back to SPEC §7 list */ }
  return {
    createModel: modelMod.createModel,
    DEFAULT_PARAMS: paramsMod.DEFAULT_PARAMS,
    PARAM_META: paramsMod.PARAM_META,
    EXPERIMENTS: expMod.EXPERIMENTS,
    runExperiment: expMod.runExperiment,
    receiptInfo,
    systems,
  };
}

function showBootError(err) {
  const box = $('#boot-error');
  box.hidden = false;
  const fileProto = location.protocol === 'file:';
  box.innerHTML = fileProto
    ? 'This page was opened from the file system, where browsers block ES modules. Run <code>npm start</code> and open <code>http://localhost:8080</code>.'
    : `The simulation core or its receipt data could not be loaded (<code>src/sim/</code>, <code>data/receipts.json</code>). ${err ? `Error: <code>${String(err.message || err).replace(/</g, '&lt;')}</code>` : ''}`;
  for (const b of document.querySelectorAll('button')) if (!b.matches('[role="tab"]')) b.disabled = true;
}

async function boot() {
  applyThemeVars(); // data colours → CSS custom properties, before any legend paints
  let core;
  try {
    core = await loadCore();
  } catch (err) {
    console.error(err);
    showBootError(err);
    return;
  }
  const app = new App(core);
  app.init();
  window.inkspection = app; // handy for the console during a demo
}

class App {
  constructor(core) {
    this.core = core;
    this.systems = core.systems;
    this.params = { ...core.DEFAULT_PARAMS };
    this.model = null;
    this.playing = false;
    this.busy = false;
    this.calibrated = false;
    this.speedIdx = 2;
    this.lastStepAt = 0;
    this.dirty = true;
    this.plotsDirty = true;
    this.lastPlotAt = 0;
    this.lastReportKey = '';
    this.view = new ReceiptView($('#world'));
    this.inky = new Inspector($('.canvas-wrap'));
    this.view.layer = this.params.showLayer ?? 'suspicion';
  }

  init() {
    this.controls = buildParamPanel($('#param-panel'), this.core.PARAM_META, this.params,
      (k, v) => this.onParam(k, v), { skip: ['showLayer'] });
    this.buildLayerControl();
    renderLegend($('#live-legend'), this.systems);
    renderLegend($('#exp-legend'), this.systems);
    this.bindToolbar();
    this.bindCanvas();
    this.bindTabs();
    this.bindKeys();
    this.exp = initExperimentsTab({
      EXPERIMENTS: this.core.EXPERIMENTS,
      runExperiment: this.core.runExperiment,
      getBaseParams: () => ({ ...this.params }),
      systems: this.systems,
    });
    const ro = new ResizeObserver(() => { this.dirty = true; this.plotsDirty = true; });
    ro.observe($('#world'));
    ro.observe($('.plot-grid'));
    this.setSpeed(this.speedIdx);
    this.setup();
    this.applyUrlOptions();
    // Canvas text uses the self-hosted faces: redraw once they have loaded.
    document.fonts?.ready.then(() => { this.dirty = true; this.plotsDirty = true; this.exp?.redraw(); });
    requestAnimationFrame((t) => this.frame(t));
  }

  /**
   * Optional URL switches for a prepared classroom link or screenshots:
   * ?demo  (forged-amount demo)  &ticks=N (advance N ticks)  &truth (show ground truth)
   * &layer=ela  &bench (run benchmark)  &tab=exp
   */
  applyUrlOptions() {
    const q = new URLSearchParams(location.search);
    if (q.has('layer')) { this.onParam('showLayer', q.get('layer')); this.controls.get('showLayer')?.set(q.get('layer')); }
    if (q.has('truth')) { $('#show-truth').checked = true; this.view.showGroundTruth = true; }
    if (q.has('demo')) this.demo();
    const n = Number(q.get('ticks')) || 0;
    for (let i = 0; i < n; i++) this.tick();
    if (q.has('bench')) this.runBenchmark();
    if (q.get('tab') === 'exp') {
      $('#tab-exp').click();
      if (q.has('exp')) { $('#exp-select').value = q.get('exp'); $('#exp-select').dispatchEvent(new Event('change')); }
      if (q.has('reps')) $('#exp-reps').value = q.get('reps');
      if (q.has('docs')) $('#exp-docs').value = q.get('docs');
      $('#exp-reps').dispatchEvent(new Event('input'));
      if (q.has('run')) $('#exp-run').click();
    }
  }

  // ── Parameters ──────────────────────────────────
  buildLayerControl() {
    const slot = $('#layer-slot');
    const meta = this.core.PARAM_META.find((m) => m.key === 'showLayer')
      || { key: 'showLayer', label: 'Heatmap', type: 'choice', options: DEFAULT_LAYERS };
    const c = createControl({ ...meta, label: 'Heatmap', help: null, type: 'choice', options: meta.options || DEFAULT_LAYERS },
      this.params.showLayer ?? 'suspicion', (k, v) => this.onParam(k, v));
    slot.append(...c.node.childNodes);
    this.controls.set('showLayer', c);
  }

  onParam(key, value) {
    this.params[key] = value;
    if (this.model?.params) {
      try { this.model.params[key] = value; } catch { /* frozen params: applies on Setup */ }
    }
    if (key === 'showLayer') this.view.layer = value;
    this.dirty = true;
    this.plotsDirty = true;
    this.updateMonitors();
  }

  resetParams() {
    this.params = { ...this.core.DEFAULT_PARAMS };
    for (const [k, c] of this.controls) c.set(this.params[k]);
    this.view.layer = this.params.showLayer ?? 'suspicion';
    this.setup();
  }

  // ── Model lifecycle ─────────────────────────────
  setup(model = null) {
    this.pause();
    this.model = model || this.core.createModel({ ...this.params });
    this.calibrated = false;
    this.view.setModel(this.model);
    this.view.onTick();
    this.afterChange(true);
    if (!model) this.narrate('Model ready. Press <b>Go</b> to watch the agents, or <b>Step</b> for one tick.');
  }

  tick() {
    const m = this.model;
    const before = m.history.length;
    try {
      m.step();
    } catch (err) {
      this.pause();
      console.error(err);
      this.narrate(`The simulation stopped with an error: ${err.message}. Press Setup to start again.`);
      return false;
    }
    this.view.onTick();
    const finished = m.history.length > before;
    this.afterChange(finished);
    if (finished && this.playing && $('#pause-doc').checked && SPEEDS[this.speedIdx] !== Infinity) this.pause();
    return true;
  }

  runOneDocument() {
    const m = this.model;
    const before = m.history.length;
    m.runDocument();
    if (m.history.length === before) {
      // At phase 5/0 runDocument may have nothing left to do: start the next document explicitly.
      m.step();
      m.runDocument();
    }
  }

  stepDocument() {
    if (this.busy) return;
    this.pause();
    try {
      this.runOneDocument();
    } catch (err) {
      console.error(err);
      this.narrate(`Step document failed: ${err.message}`);
    }
    this.view.onTick();
    this.afterChange(true);
  }

  afterChange(historyChanged) {
    this.dirty = true;
    if (historyChanged) this.plotsDirty = true;
    this.updateMonitors();
    this.updateNarration();
    this.updateReport();
    this.updateInky();
  }

  updateInky() {
    const adj = currentAdjudication(this.model);
    this.inky.update({ model: this.model, busy: this.busy, tier: adj?.tier });
  }

  play() {
    if (this.busy) return;
    if (!this.model) this.setup();
    this.playing = true;
    this.lastStepAt = 0;
    const b = $('#btn-go');
    b.textContent = 'Pause';
    b.setAttribute('aria-pressed', 'true');
  }

  pause() {
    this.playing = false;
    const b = $('#btn-go');
    b.textContent = 'Go';
    b.setAttribute('aria-pressed', 'false');
  }

  setSpeed(i) {
    this.speedIdx = i;
    $('#speed').value = i;
    $('#speed-out').textContent = speedLabel(SPEEDS[i]);
    const s = SPEEDS[i];
    this.view.tweenMs = s === Infinity ? 0 : Math.min(380, 850 / s);
  }

  frame(now) {
    if (this.playing && this.model && !this.busy) {
      const s = SPEEDS[this.speedIdx];
      if (s === Infinity) {
        const t0 = performance.now();
        while (this.playing && performance.now() - t0 < 14) if (!this.tick()) break;
      } else if (now - this.lastStepAt >= 1000 / s) {
        this.lastStepAt = now;
        this.tick();
      }
    }
    if (this.dirty || this.view.animating(now)) {
      this.view.draw(now);
      this.dirty = false;
    }
    if (this.plotsDirty && now - this.lastPlotAt > 250) {
      this.drawPlots();
      this.lastPlotAt = now;
    }
    requestAnimationFrame((t) => this.frame(t));
  }

  drawPlots() {
    this.plotsDirty = false;
    renderLivePlots({
      f1: $('#plot-f1'), workload: $('#plot-workload'), hist: $('#plot-hist'), catch: $('#catch'),
    }, this.model, this.systems);
  }

  // ── Benchmark (chunked so the page stays responsive) ──
  async runBenchmark() {
    if (this.busy) return;
    this.pause();
    this.busy = true;
    this.setBusyUi(true);
    const wrap = $('#bench-wrap');
    const prog = $('#bench-progress');
    const status = $('#bench-status');
    wrap.hidden = false;
    prog.value = 0;
    try {
      this.setup();
      const m = this.model;
      status.textContent = `Calibrating thresholds on ${m.params.validationDocs ?? this.params.validationDocs} validation documents…`;
      prog.removeAttribute('value');
      await nextFrame();
      await nextFrame();
      m.calibrate();
      this.calibrated = true;
      const n = Number(this.params.nDocuments) || 200;
      prog.value = 0;
      let done = 0;
      while (done < n) {
        const t0 = performance.now();
        while (done < n && performance.now() - t0 < 30) {
          this.runOneDocument();
          done++;
        }
        prog.value = done / n;
        status.textContent = `${done} / ${n} docs`;
        this.view.onTick();
        this.afterChange(true);
        this.drawPlots();
        await nextFrame();
      }
      status.textContent = `Done · ${n} docs · calibrated`;
      status.title = `Benchmark done: ${n} documents at calibrated thresholds (target recall ${this.params.targetRecall}).`;
      this.narrate(`Benchmark finished. Plots below compare all ${this.systems.length} systems on the same ${n} receipts.`);
    } catch (err) {
      console.error(err);
      status.textContent = `Benchmark failed: ${err.message}`;
    } finally {
      this.busy = false;
      this.setBusyUi(false);
      setTimeout(() => { if (!this.busy) wrap.hidden = true; }, 6000);
    }
  }

  setBusyUi(on) {
    this.updateInky();
    for (const id of ['btn-setup', 'btn-step', 'btn-go', 'btn-stepdoc', 'btn-bench', 'btn-demo', 'btn-csv', 'btn-reset']) {
      const b = document.getElementById(id);
      if (b) b.disabled = on;
    }
    // Parameters are read throughout a benchmark; lock the panel so a slider cannot change them mid-run.
    const panel = $('#param-panel');
    panel.inert = on;
    panel.classList.toggle('locked', on);
  }

  // ── Demo: forged amount ─────────────────────────
  findDemoModel() {
    const base = { ...this.params };
    if (!(base.forgeryRate > 0)) base.forgeryRate = 0.3;
    const start = Number(base.seed) || 1;
    for (let k = 0; k < 500; k++) {
      const seed = start + k;
      const m = this.core.createModel({ ...base, seed });
      for (let i = 0; i < 3 && !m.doc; i++) m.step();
      const doc = m.doc;
      if (doc && doc.forged && (doc.forgeryTypes || []).includes('amount-edit')) return { m, seed, base };
    }
    return null;
  }

  demo() {
    if (this.busy) return;
    this.pause();
    const found = this.findDemoModel();
    if (!found) {
      this.narrate('No amount-edit receipt found in 500 seeds. Raise the forgery rate and try again.');
      return;
    }
    const { m, seed, base } = found;
    this.params.seed = seed;
    this.controls.get('seed')?.set(seed);
    if (base.forgeryRate !== this.params.forgeryRate) {
      this.params.forgeryRate = base.forgeryRate;
      this.controls.get('forgeryRate')?.set(base.forgeryRate);
    }
    this.setup(m);
    const n = m.doc.words.filter((w) => w.tampered).length;
    this.narrate(`Demo receipt ready (seed ${seed}): the forger edited ${n === 1 ? 'one amount' : `${n} words`}. `
      + 'Press <b>Go</b> and watch the agents. Switch on <b>Show ground truth</b> afterwards to check.');
  }

  // ── Original scan ───────────────────────────────
  /** Shows the scanned receipt the current document was copied from (when "Show scan" is on). */
  updateScan() {
    if ($('#scan-pane').hidden) return;
    const doc = this.model?.doc;
    const key = doc ? `${doc.templateSplit}/${doc.templateId}` : '';
    if (key === this.lastScanKey) return;
    this.lastScanKey = key;
    const img = $('#scan-img');
    const cap = $('#scan-cap');
    if (!doc?.templateId) {
      img.removeAttribute('src');
      img.alt = '';
      cap.textContent = 'No receipt yet. Press Setup, then Go.';
      return;
    }
    img.alt = `Original scan of receipt ${doc.templateId} (${doc.words[0]?.text ?? ''})`;
    img.onerror = () => {
      img.removeAttribute('src');
      cap.innerHTML = `Scan <code>${doc.templateId}</code> not found. Copy the scans with <code>node scripts/copy-scans.mjs --from &lt;findit2 folder&gt;</code>.`;
    };
    img.src = `data/findit2/${doc.templateSplit}/${doc.templateId}.png`;
    cap.innerHTML = `<b>Original scan</b> · <code>${doc.templateId}</code>, genuine. Simulated edits are not drawn on it.`;
  }

  // ── Monitors, narration, report ─────────────────
  updateMonitors() {
    const m = this.model;
    if (!m) return;
    const adj = currentAdjudication(m);
    const phase = m.phase ?? 0;
    const ev = evidenceList(m);

    // One quiet meta line replaces the old tick/doc/done/truth tiles: an audience needs the
    // pipeline and the verdict, the bookkeeping only has to be findable.
    // The stage's corner meta names the receipt on the sheet; the pipeline's names the run.
    const stage = [m.doc ? `Receipt #${m.doc.id}` : 'Receipt · not printed'];
    if (m.doc) stage.push(`${m.doc.lines} lines`, `seed ${m.params?.seed ?? this.params.seed}`);
    if (this.view.showGroundTruth && m.doc) {
      stage.push(m.doc.forged ? `truth: forged (${(m.doc.forgeryTypes || []).join(', ')})` : 'truth: clean');
    }
    $('#stage-meta').textContent = stage.join(' · ');
    this.updateScan();
    $('#m-meta').textContent = `tick ${m.tick ?? 0} · ${m.history.length} processed`;

    // Per-step live notes: which agents produced how much evidence of which modality.
    const count = (mod) => ev.filter((e) => modalityOf(e) === mod).length;
    const failed = (k) => (m.agents?.[k] || []).filter((a) => a.failed).length;
    const notes = {
      1: m.doc ? `${m.doc.lines} lines printed${failed('vision') + failed('ocr') + failed('logic') ? `, ${failed('vision') + failed('ocr') + failed('logic')} agents down` : ''}` : 'prints the receipt, dispatches agents',
      2: phase >= 1 ? `${count('vision')} pixel · ${count('typography')} type evidence` : 'scan pixels, read text and type',
      3: phase >= 3 ? `${count('semantic')} rule evidence` : 'check rules R1–R5 on OCR values',
      4: adj ? `${ev.length} items fused` : 'fuse evidence word by word',
    };
    for (const li of document.querySelectorAll('#phase-track li')) {
      const p = Number(li.dataset.phase);
      li.classList.toggle('active', p === phase);
      li.classList.toggle('done', p < phase || phase === 5);
      if (p === phase) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      li.querySelector('.step-note').textContent = notes[p];
    }

    $('#m-score').textContent = adj ? fmtNum(adj.docScore, 2) : '–';
    $('#m-score').classList.toggle('pending', !adj);
    const st = adj ? tierStyle(adj.tier) : null;
    $('#m-tier').innerHTML = st
      ? `<span class="tier" style="--tier-fill:${st.fill};--tier-ink:${st.ink}">${tierIconSvg(st.icon)}${st.label}</span>`
      : `<span class="tier pending">${tierIconSvg('pending')}Pending</span>`;
    const tr = m.params?.tReview ?? m.thresholds?.inkspection;
    $('#m-treview').innerHTML = tr != null
      ? `Review ≥ ${fmtNum(tr, 2)} <span class="muted">${m.calibrated ? 'calibrated' : 'default'}</span><br>High risk ≥ ${fmtNum(m.params?.tHigh ?? 0.85, 2)}`
      : '';
  }

  narrate(html) {
    this._manualNarration = html;
    $('#narration').innerHTML = html;
  }

  updateNarration() {
    const m = this.model;
    if (!m) return;
    const doc = m.doc;
    const ev = evidenceList(m);
    let html = this._manualNarration || '';
    const phase = m.phase ?? 0;
    if (phase === 0 && !doc) { if (!html) html = 'Model ready. Press <b>Go</b> or <b>Step</b>.'; }
    else {
      this._manualNarration = null;
      const failed = ['vision', 'ocr', 'logic'].flatMap((k) => m.agents?.[k] || []).filter((a) => a.failed).length;
      if (phase === 1) {
        html = `<b>Orchestrator</b> printed receipt #${doc?.id} with ${doc?.lines ?? '?'} lines and dispatched the agents`
          + (failed ? `; ${failed} agent${failed > 1 ? 's are' : ' is'} out of service for this document.` : '.');
      } else if (phase === 2) {
        const ys = (m.agents?.vision || []).filter((a) => !a.failed && Number.isFinite(a.y)).map((a) => a.y);
        const y = ys.length ? Math.min(...ys) : null;
        const line = y != null ? doc.words.find((w) => w.y === y)?.lineId : null;
        html = `<b>Vision agents</b> are scanning ${line != null ? `line ${line + 1} of ${doc.lines}` : 'the receipt'}; `
          + `<b>OCR agents</b> read each line and measure the typography. Evidence so far: ${ev.length}.`;
      } else if (phase === 3) {
        const fired = [...new Set(ev.filter((e) => String(e.source).startsWith('semantic')).map((e) => String(e.source).replace('semantic-', '')))];
        html = `<b>Logic agents</b> check R1–R5 on the OCR values. ${fired.length ? `Failed: ${fired.join(', ')}.` : 'No rule has failed yet.'}`;
      } else if (phase >= 4) {
        const adj = currentAdjudication(m);
        const st = adj ? tierStyle(adj.tier) : null;
        html = adj
          ? `<b>Adjudicator</b> fused ${ev.length} evidence items word by word: document score ${fmtNum(adj.docScore, 2)}, tier <b>${st?.label ?? adj.tier}</b>. The audit report is on the right.`
          : '<b>Adjudicator</b> is fusing the evidence.';
        if (phase === 5) html += ' The next tick prints a new receipt.';
      }
    }
    $('#narration').innerHTML = html;
  }

  updateReport() {
    const m = this.model;
    const root = $('#report');
    if (!m) return;
    const ev = evidenceList(m);
    const adj = currentAdjudication(m);
    const key = `${m.doc?.id}|${m.phase}|${ev.length}|${adj ? 1 : 0}|${this.view.highlightWordId}`;
    if (key === this.lastReportKey) return;
    this.lastReportKey = key;
    const openEv = root.querySelector('details.ev-list')?.open ?? !adj;
    root.innerHTML = '';
    const words = new Map((m.doc?.words || []).map((w) => [w.id, w]));

    if (adj) {
      // The adjudicator's report lines name the flagged words; render each as a structured
      // finding (word, fused p, one row per evidence item) built from the same evidence ids.
      const flagged = flaggedWordIds(adj);
      if (!flagged.length) {
        root.append(el('p', { class: 'muted', text: 'No word reached p ≥ 0.5, so the report makes no claims.' }));
      } else {
        root.append(el('p', { class: 'report-lede', text: `${flagged.length} word${flagged.length > 1 ? 's' : ''} flagged. Select one to find it on the receipt.` }));
        const ol = el('ol', { class: 'findings' });
        flagged.forEach((wid, i) => {
          const w = words.get(wid);
          const p = wordScoreOf(adj, wid);
          const wev = ev.filter((e) => e.wordId === wid);
          const mods = MODALITY_ORDER.filter((mod) => wev.some((e) => modalityOf(e) === mod));
          const doubtful = (mod) => wev.filter((e) => modalityOf(e) === mod).every((e) => e.likelyMisread);
          const pressed = wid === this.view.highlightWordId;
          const head = `<span class="f-word">${esc(w ? w.text : `#${wid}`)}</span>`
            + `<span class="f-p">p ${fmtNum(p, 2)}</span>`
            + `<span class="f-mods">${mods.map((mod) => modalityChip(mod, doubtful(mod))).join('')}</span>`;
          const rows = wev.map((e) => `<li class="f-ev" style="--mod:${MODALITY_STYLE[modalityOf(e)].color}">`
            + `${modalityIcon(modalityOf(e), e.likelyMisread)}`
            + `<span class="f-ev-id">ev ${e.id}</span>`
            + `<span class="f-ev-reason">${esc(e.reason ?? e.source)}${e.likelyMisread && !/misread/i.test(e.reason ?? '') ? ' <em>(likely misread)</em>' : ''}</span></li>`).join('');
          const btn = el('button', { type: 'button', class: 'finding', 'aria-pressed': pressed ? 'true' : 'false',
            html: `${deltaSvg(i + 1)}<span class="f-body"><span class="f-head">${head}</span><ul class="f-evs">${rows}</ul></span>` });
          btn.addEventListener('click', () => this.highlight(wid === this.view.highlightWordId ? null : wid));
          ol.append(el('li', {}, btn));
        });
        root.append(ol);
      }
    } else if (!ev.length) {
      root.append(el('p', { class: 'muted', text: m.doc ? 'No evidence yet. The adjudicator writes the report in phase 4.' : 'The adjudicator writes the report in phase 4. Every claim cites evidence ids.' }));
    }

    if (ev.length) {
      const rows = ev.map((e) => {
        const w = words.get(e.wordId);
        return `<tr><td>${e.id}</td><td class="src">${modalityIcon(modalityOf(e), e.likelyMisread)} ${e.source}</td><td>#${e.wordId} ${w ? `'${String(w.text).replace(/</g, '&lt;')}'` : ''}</td><td>${fmtNum(e.score, 2)}</td><td>${String(e.reason ?? '').replace(/</g, '&lt;')}${e.likelyMisread && !/misread/i.test(e.reason ?? '') ? ' <em>(likely misread)</em>' : ''}</td></tr>`;
      }).join('');
      const det = el('details', { class: 'ev-list', open: openEv }, [
        el('summary', { text: `Evidence collected (${ev.length})` }),
        el('div', { class: 'table-scroll', html: `<table><thead><tr><th scope="col">id</th><th scope="col">source</th><th scope="col">word</th><th scope="col">score</th><th scope="col">reason</th></tr></thead><tbody>${rows}</tbody></table>` }),
      ]);
      root.append(det);
    }
  }

  highlight(wordId) {
    this.view.highlightWordId = wordId;
    this.dirty = true;
    this.lastReportKey = '';
    this.updateReport();
  }

  // ── Bindings ────────────────────────────────────
  bindToolbar() {
    $('#btn-setup').addEventListener('click', () => this.setup());
    $('#btn-step').addEventListener('click', () => { this.pause(); if (!this.model) this.setup(); this.tick(); });
    $('#btn-go').addEventListener('click', () => (this.playing ? this.pause() : this.play()));
    $('#btn-stepdoc').addEventListener('click', () => this.stepDocument());
    $('#btn-bench').addEventListener('click', () => this.runBenchmark());
    $('#btn-demo').addEventListener('click', () => this.demo());
    $('#btn-reset').addEventListener('click', () => this.resetParams());
    $('#btn-csv').addEventListener('click', () => {
      if (!this.model?.history.length) { this.narrate('Nothing to export yet: process at least one document.'); return; }
      downloadText(`inkspection-history-seed${this.params.seed}.csv`, this.model.exportCsv());
    });
    $('#speed').addEventListener('input', (e) => this.setSpeed(Number(e.target.value)));
    $('#show-scan').addEventListener('change', (e) => {
      $('#scan-pane').hidden = !e.target.checked;
      this.lastScanKey = '';
      this.updateScan();
      this.dirty = true; // the canvas shares the row with the scan: redraw at the new width
    });
    $('#show-truth').addEventListener('change', (e) => {
      this.view.showGroundTruth = e.target.checked;
      this.dirty = true;
      this.updateMonitors();
    });
  }

  bindCanvas() {
    const canvas = $('#world');
    const tip = $('#tooltip');
    const esc = (s) => String(s ?? '').replace(/</g, '&lt;');
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      const hit = this.view.hitTest(e.clientX - r.left, e.clientY - r.top);
      if (!hit) { tip.hidden = true; return; }
      let html;
      if (hit.evidence) {
        const ev = hit.evidence;
        html = `<strong>ev ${ev.id}</strong> · ${esc(ev.source)} · score ${fmtNum(ev.score, 2)}<br>${esc(ev.reason)}${ev.likelyMisread ? '<br><span class="tt-muted">likely OCR misread</span>' : ''}`;
      } else {
        const w = hit.word;
        const evs = evidenceList(this.model).filter((x) => x.wordId === w.id);
        const p = wordScoreOf(currentAdjudication(this.model), w.id);
        html = `<strong>#${w.id} '${esc(w.text)}'</strong> <span class="tt-muted">${esc(w.kind)}</span>`
          + (w.ocrValue != null ? `<br>OCR read: ${esc(typeof w.ocrValue === 'object' ? JSON.stringify(w.ocrValue) : w.ocrValue)} (conf ${fmtNum(w.ocrConf, 2)})` : '')
          + (p != null ? `<br>Fused p = ${fmtNum(p, 2)}` : '')
          + (this.view.showGroundTruth ? `<br>Ground truth: ${w.tampered ? `forged (${esc(w.forgeryType)})` : 'clean'}` : '')
          + (evs.length ? `<ul>${evs.map((x) => `<li>ev ${x.id} ${esc(x.source)} ${fmtNum(x.score, 2)}</li>`).join('')}</ul>` : '<br><span class="tt-muted">No evidence on this word</span>');
      }
      tip.innerHTML = html;
      tip.hidden = false;
      const x = e.clientX - r.left + 14;
      const y = e.clientY - r.top + 14;
      tip.style.left = `${Math.min(x, r.width - tip.offsetWidth - 6)}px`;
      tip.style.top = `${Math.min(y, r.height - tip.offsetHeight - 6)}px`;
    });
    canvas.addEventListener('mouseleave', () => (tip.hidden = true));
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      const hit = this.view.hitTest(e.clientX - r.left, e.clientY - r.top);
      const wid = hit?.word?.id ?? hit?.evidence?.wordId ?? null;
      this.highlight(wid === this.view.highlightWordId ? null : wid);
    });
  }

  bindTabs() {
    const tabs = [...document.querySelectorAll('[role="tab"]')];
    const select = (tab) => {
      for (const t of tabs) {
        const on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      }
      if (tab.id === 'tab-exp') { this.pause(); requestAnimationFrame(() => this.exp.redraw()); }
      else { this.dirty = true; this.plotsDirty = true; }
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        next.focus();
        select(next);
      });
    });
    window.addEventListener('resize', () => { if (!$('#panel-exp').hidden) this.exp.redraw(); });
  }

  bindKeys() {
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if ($('#panel-live').hidden) return;
      const t = e.target;
      if (t.closest && t.closest('input, select, textarea, button, summary, [role="tab"]')) return;
      if (this.busy) return; // no stepping or re-setup while a benchmark runs
      if (e.key === ' ') { e.preventDefault(); this.playing ? this.pause() : this.play(); }
      else if (e.key === '.') { this.pause(); this.tick(); }
      else if (e.key === 's' || e.key === 'S') this.setup();
    });
  }
}

boot();
