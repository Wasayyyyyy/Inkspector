# Stage 2b: UI Coder log

**Agent:** Claude (Opus 5.5) in Claude Code, UI Coder role (`pipeline/prompts/02b-ui-coder.md`).
**Scope:** `index.html`, `css/style.css`, `src/ui/*`. I did not touch `src/sim/`, `tests/` or `scripts/`.
When I started, `src/sim/` was empty, so I wrote to the SPEC. Once the Core Coder's files appeared,
I checked my code against them and ran the app with `scripts/serve.mjs`. I took screenshots at
1366×768 and 1920×1080 for: the idle page, the demo mid-sweep, the demo after adjudication, a
200-document benchmark, and the experiments tab while running.

## Files
| File | Purpose |
|---|---|
| `index.html` | App shell. Two ARIA tabs: Live model and Experiments. Toolbar, receipt card, monitors, audit report, parameter panel, plot grid. |
| `css/style.css` | Light theme. Serif headings (Palatino-class system serif), Segoe/system sans for UI text, tabular numbers, visible focus rings, reduced-motion support, responsive breakpoints at 1180 and 820 px. |
| `src/ui/main.js` | Entry point. Loads the core with dynamic `import()` and shows a readable error banner if it fails (including the `file://` case). The `App` class holds the rAF loop, Setup/Step/Go/Step document, the chunked benchmark, the forged-amount demo, monitors, narration, the audit report, the canvas tooltip and click-to-highlight, keyboard shortcuts and URL options. |
| `src/ui/receipt-view.js` | Canvas world view: thermal-paper receipt with line 0 at the top, heatmap layers, a scan band, vision-agent chips that move between lines (tweened), OCR markers, R1–R5 logic badges, evidence dots linked to words (animated as they appear), the tier stamp, the ground-truth outline, and hit testing. |
| `src/ui/charts.js` | Hand-drawn canvas charts: line chart (CI bands, categorical x for E5, direct end labels that never overlap), bar chart, two-group histogram with threshold markers. |
| `src/ui/live-plots.js` | Running F1, review workload, the Inkspection score histogram (forged vs clean) and the catch-matrix table. |
| `src/ui/experiments-tab.js` | Picks E1–E6, reps and docs per run. Runs in the browser with progress, plots metric vs. swept value with 95 % CI bands, shows an accessible data table and offers CSV download. |
| `src/ui/controls.js` | Builds grouped, labelled controls from `PARAM_META`: sliders with live value readout, switches, selects, and help text linked with `aria-describedby`. |
| `src/ui/theme.js` | One fixed colour, dash pattern and marker per system. The colours are Okabe–Ito, and each has a darker shade for text labels. Also holds modality styles, tier styles and phase names. |
| `src/ui/util.js` | DOM helpers, HiDPI canvas fitting, CSV and download helpers, progress normalisation. |

## Layout decisions
- **Three columns at ≥ 1180 px:** receipt | monitors + audit report | parameters (scrolls inside its card). Plots go in a 2×2 grid below, which becomes 4 across at ≥ 1680 px (projector).
  - **Deviation from SPEC §11:** the audit report sits in the middle column next to the receipt, not at the bottom of the page. The live demo needs the report and the receipt on screen together at 1366×768.
- **Sticky toolbar.** "Demo: forged amount" is visually separate, so a presenter can find it at once.
- **Narration line above the canvas** (`aria-live`). It says in plain words what is happening in each phase, e.g. "Vision agents are scanning line 5 of 10…".
- **Vision agents** are lettered chips (E/N/G/C/W) drawn at their real `x` lanes. They ride in the blank row above the line being scanned, with a blue scan band on that line. They are hidden after phase 2, when they are done.
- **OCR agents** are squares at line starts. They fill in once the line is read; a failed agent is drawn with an X.
- **Logic agents** are R1–R5 badges under the receipt, with states pending / ok / "!" fired / off (failed).
- **The tier stamp** lands in a blank header area above line 0, so it never covers an amount.
- **Colour is never the only cue:**
  - Systems have their own dash pattern and marker, plus direct labels and a legend.
  - Evidence modalities use circle / square / triangle shapes, and a hollow shape means "likely misread".
  - The forged/clean histogram uses filled vs dashed-outline bars.
  - Tiers are always written out as text.
  - Experiment plots have a data table.
- **"Pause after each document"** (on by default) stops Go when the adjudicator records a document. This lets a presenter talk over the stamp and the report.
- **URL options** for a prepared classroom link: `?demo&ticks=N&truth&layer=ela&bench&tab=exp&exp=E5&reps=2&docs=50&run`.
- **Keyboard shortcuts:** Space = Go/Pause, `.` = Step, S = Setup.

## SPEC API relied on
- **Model:** `createModel(params)`, `model.step()`, `runDocument()`, `calibrate()`, `exportCsv()`, `phase`, `tick`, `doc`, `agents.{vision,ocr,logic}`, `evidence.all()`, `adjudication.{wordScores (Map), docScore, tier, report}`, `history`, `params`, `thresholds`, `calibrated`.
- **Params and experiments:** `DEFAULT_PARAMS`, `PARAM_META`, `EXPERIMENTS`, `runExperiment(key, {reps, nDocuments, baseParams, onProgress})`.
- **Baselines:** `SYSTEMS` from `baselines.js`, imported optionally. If that import fails, the UI uses the hard-coded SPEC §7 list.
- **Agent fields:** `check`, `x`, `y`, `failed`, `done`, `lineId`, `rule`.
- **Word and evidence fields:** as in SPEC §4.
- I do not use `metrics.js` directly. Running F1 and workload are computed in the UI from history scores against `model.thresholds`, the same definition `summary()` uses.

## Ambiguities found in the SPEC
1. **Which modules the UI may import.** §0 lists the modules the UI may import and does not include `baselines.js`, but my prompt says to use `SYSTEMS` from it. I made the import optional with a fallback. `WORLD` lives in `document.js`, which the UI may not import, so I copied it (40×50) into `receipt-view.js`.
2. **Meaning of `model.phase`.** The SPEC does not say whether it is the phase just executed or the next one. The implementation reports the phase just executed. The UI treats `adjudication` as belonging to the receipt on screen only when `phase ≥ 4`; in phases 1–3 it still holds the previous document's result. This matters for the stamp, the heatmap and the report.
3. **History flags vs `summary()`.** `history[].flagged` is stored at record time, but `summary()` re-flags every document with the current thresholds. The plots follow `summary()`.
4. **`runBenchmark` blocks the page.** It is synchronous, and `runExperiment` yields only a microtask (`await Promise.resolve()`), which does not let the browser repaint.
   - Benchmark: the UI runs its own chunked loop (`calibrate()` and then `runDocument()` in ~30 ms slices with a `setTimeout` yield). Each benchmark starts from a fresh Setup, so calibration applies to every document.
   - Experiments: the UI's `onProgress` returns a `setTimeout` promise, which `runExperiment` awaits. The page repaints between reps; one rep itself is still synchronous.
5. **The demo receipt is not calibrated.** `tReview` stays at the 0.5 default; the monitor says "default" or "calibrated". If `forgeryRate` is 0, the demo raises it to 0.3 so that a forged receipt can be found, and updates the slider to show this.

## Known issues and notes for the Reviewer
- **Possible sim calibration problem (Reviewer should check):** after a 200-document benchmark (seed 42/62, defaults), many clean documents have Inkspection scores of 0.25–0.75. At target recall 0.95 the review workload is 60–100 % for every system, and F1 is about 0.45–0.57.
- **Canvas accessibility:** the canvas is not keyboard-navigable. The audit report and the evidence table carry the same information, and report lines are buttons that highlight their word on the canvas.
- **Experiments cannot be cancelled** (the core API has no abort). Run is disabled while a run is in progress.
- **Small receipt text at 1366×768:** the receipt font is about 10–12 px. It scales with the canvas and is larger on a 1080p projector.
- **impeccable:** there was no PRODUCT.md, and as a subagent I could not interview the user, so the design direction is inferred from the brief. The design detector reports only one item, an advisory about em-dashes; these are the "—" placeholders for empty values in the monitors and tables.
