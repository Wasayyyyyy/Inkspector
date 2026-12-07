---
version: 1
slug: "app-html"
primary_target: "app.html"
related_targets: ["src/ui/main.js","src/ui/receipt-view.js","src/ui/experiments-tab.js","src/ui/live-plots.js","src/ui/charts.js","css/app.css","css/site.css"]
---

# Surface brief: app.html (Live model + Experiments)

Mode: **Operate** (both tabs). Written by `shape` in stage 5a with no answer channel: every point marked
*(assumed)* was inferred from PRODUCT.md, DESIGN.md, ARCHITECTURE §15, RESULTS.md and the 5a captures
(`docs/design/shots/05a/`), not confirmed by the team. Visual authority: the incumbent world in
DESIGN.md ("The Evidence Desk"). This is an extension inside that world, not a redesign; no direction
contract, no new visual world.

**Revision 1 (stage 5c, 2026-12-07).** The app moved from `index.html` to `app.html` (index.html becomes the landing, explain.html the explanation; stage 5d). The visual authority is now the **Inspection Sheet** world in DESIGN.md (a redesign derived from ReDez, pinned by the team), replacing the Evidence Desk. The job, storyline, states and backlog below still hold; the direction contract at the end supersedes §3's "within the incumbent world" and §9's "colour vocabulary is fixed" (it was re-derived for the new world with the same redundancy).

## 1. Job and audience

- **Presenters** (the two students) drive the app on a classroom projector (1366×768 or 1920×1080,
  lit room) while talking. They need every beat of the demo to start from one obvious control and
  to stay readable without them pointing at it.
- **Audience** (instructor and classmates) have never seen the model. They watch from up to
  ~10 m away and can't interact. They must leave knowing: agents put evidence on the *same word*
  from different modalities, and that corroboration is what raises the tier.
- **Working use** (the same two students, at a desk): run benchmarks and E1–E6, read and export results.

## 2. Outcome and proof

- **Live model succeeds** when a viewer can say "the picture, the font and the arithmetic all
  pointed at 36.5, so it went to review", without reading the side panels.
- **Experiments succeed** when a viewer can read, from one chart, whether Inkspection beats the
  baselines on the swept condition, and by how much relative to chance, honestly (same documents,
  same operating point, CIs visible).
- Proof material is all real model output: the forged-amount demo receipt, evidence ids, the
  audit report, benchmark history, E1–E6 rows. No invented numbers; everything is labelled synthetic.

## 3. Direction (within the incumbent world)

**Thesis: the word is the stage.** The focal moment of the whole app is *convergence*: markers
from two or three modalities arriving on one word, then the stamp. Everything else (pipeline,
verdict, report, charts) is a caption for what happens on the receipt. Implementation consequence
for later stages: give convergence more emphasis than single evidence, and make the side panels
quieter during phases 2–3 and louder only at their own beat.

### Demo storyline (ARCHITECTURE §15.5; must keep working)

| Beat | Presenter action | What the audience must see | Where the eye should be |
|---|---|---|---|
| 0 Ready | (page loaded) | An empty receipt; one line that says what to press | Narration + Demo button |
| 1 Print | **Demo: forged amount** | Receipt prints (Orchestrator, phase 1) | Receipt |
| 2 Sweep | **Go** | Vision agents (E N G C W) sweep line by line under a blue band; OCR squares fill per line; first evidence grows on a word | Receipt, the sweep band |
| 3 Evidence lands | (running) | Pixel and type markers attach to **36.5** | The 36.5 line |
| 4 Logic fires | (running) | R-badges flip to "!" ; rule triangles attach (hollow if the OCR read is doubtful) | R-badges, then 36.5 |
| 5 Verdict | (auto-pause after document) | Stamp lands on the receipt; score + tier; report lists 36.5 with Pixel + Type + Rule chips | Stamp, then verdict |
| 6 Trace | Click the finding | 36.5 highlights on the receipt; each claim cites ev ids | Receipt highlight |
| 7 Truth | **Show ground truth** | FORGED box on the word the agents converged on | Receipt |
| 8 Scale up | **Run benchmark**, scroll | Running F1, review workload, score histogram, catch rate | Results so far |
| 9 Answer | **Experiments** tab, E1/E2 | Metric vs swept condition per system with CIs | Experiment chart |

**Honesty constraint for beat 5** (sim is frozen): the forged-amount demo currently ends at
**REVIEW 0.60**, not HIGH RISK, because its rule evidence is flagged "likely OCR misread"
(02c log, 05a `done` captures). The UI must narrate exactly what happened ("raised to REVIEW"),
never imply HIGH RISK, and never style REVIEW as a failure of the demo.

## 4. Scope and boundaries

- In scope: hierarchy, type sizes, layout, states, copy, motion and emphasis on both tabs of
  `index.html` (files: `index.html`, `css/`, `src/ui/`).
- Untouched: `src/sim/`, tests, experiment scripts; the system/modality colour + dash + marker +
  shape vocabulary in `theme.js` (DESIGN.md "Two Languages" and "Redundant Encoding" rules); the
  toolbar's demo order; keyboard shortcuts (Space, ., S); the evidence-id traceability of the report.
- Anti-goals: a dashboard of equal tiles; a dark "cyber forensics" restyle; anything that implies
  real image forensics; motion that hides state from reduced-motion users; a landing/hero.

## 5. Hierarchy

**Live model, demo viewport (1366×768 must fit beats 0–7 without scrolling):**
1. Receipt canvas: agents, evidence, stamp (largest area, highest contrast).
2. Verdict: score + tier (one number, one label).
3. Pipeline phase: which agent is acting now.
4. Audit finding(s): the cross-modal chips are the proof.
5. Narration line: one sentence per beat.
6. Controls: Demo and Go dominant; the rest secondary; benchmark/export tertiary.
7. Legend, parameters, plots: reference material, below or quiet.

**Experiments:** chart (with the answer) › metric choice › experiment choice + Run › run settings ›
data table / CSV.

## 6. States and ranges

| Surface | States that must be designed |
|---|---|
| Live: boot | core failed to load; opened from `file://` (boot-error box; all buttons disabled) |
| Live: model | set up, no receipt; phases 1–4; document done + paused; running (Go = Pause); stepping |
| Live: receipt | 0–13 lines; 0 to ~15 evidence items, up to ~9 per word (overflow "+n"); hollow misreads; failed vision / OCR / logic agents; heatmap none / suspicion / pixel layers; ground truth on; selected word |
| Live: verdict | pending (today a grey bar that reads as broken); Clear / Review / High risk; score 0.00–1.00 |
| Live: report | before phase 4 (raw evidence table); 0 findings (Clear, nothing flagged); 1–5+ findings, long reasons; overflow scroll |
| Live: benchmark | running (progress, params locked); done; plots empty ("No documents yet") vs 1–1000 documents |
| Experiments | none run (empty chart: the message is struck through by the 0.5 gridline); running (progress %, runs); done; failed (message names the error); metric switch; 1–50 reps (CI width varies hugely); data table open |
| Both | 1366×768 and 1920×1080 projector; ≤820px stacked; `prefers-reduced-motion`; keyboard only |

## 7. Open UX problems (seen in the 5a captures; backlog for 5b–5f)

Live model
1. **Projector legibility.** Most supporting text is 0.76–0.82rem (≈11–12px at 1366): pipeline
   notes, legend, meta line, evidence rows, thresholds. Seven type sizes between 0.76 and 0.92rem
   make no visible scale. (typeset)
2. **The convergence moment is not emphasized.** Three modalities on 36.5 look the same as one
   marker on any other word; the report's chips carry the point but sit in a side panel.
3. **Pending verdict looks broken**: "—" renders as a short grey bar, "Tier pending" floats.
4. **Receipt under-uses its well.** At 1920×1080 the paper takes ~70% of the well width and the top
   ~15% is blank (stamp space); at 1366 receipt text is ~14px. Paper size is the main lever on legibility.
5. **Evidence arcs cross other words** (e.g. TAX 8% → margin runs across "6.06").
6. **Receipt legend** is two lines of 0.8rem text under the canvas: necessary to decode, too small to
   read on a projector, and it explains 7 symbols at once instead of at the beat they appear.
7. **Report before phase 4** is a dense raw evidence table that competes with the receipt during the sweep.
8. **Toolbar weight**: 9 controls in one row with equal-weight benchmark/export; the speed slider
   label "2 ticks/s" is the only feedback on pace.
9. **Results so far**: direct labels at the right edge of the F1 chart stack and collide
   (four baselines within 0.03); the catch-rate table is almost uniformly green at 79–100%, so its
   tint discriminates little.

Experiments
10. **CI bands overlap into a muddy wash**: five translucent bands cover the whole plot; the
    lines are hard to follow and the bands can't be told apart.
11. **No chance reference.** RESULTS.md reads every result against the no-skill level
    (F1 ≈ 0.46, PR-AUC ≈ 0.30 at 30% forged), but the chart doesn't show it, so baselines sitting
    on the floor look like they're doing something.
12. **No stated answer**: title uses the parameter identifier ("F1 vs pixelTraceStrength"); the
    x-axis is the raw identifier; nothing says what the sweep means in plain words.
13. **Run settings** default to 5 reps × 100 docs; 2-rep runs produce huge CIs with no warning.
    The coupling "uses the current Live-model parameters" is a hint line, easy to miss.
14. **Empty state** strikes the message through the 0.5 gridline; the left column leaves a large
    blank area below the form at 1366×768.

## 8. Interaction and layout intent

- Keep the Live two-column demo grid; any re-layout must keep beats 0–7 above the fold at 1366×768.
- Panels respond to the phase: the active beat's panel gains emphasis, the others recede (no
  hiding: the presenter may point at any of them).
- Feedback follows the agents' real timing (tick tweens, 450ms evidence growth, 380ms stamp); one
  authored moment (convergence → stamp), not effects on every element.
- Experiments: the chart carries its own takeaway; series emphasis on Inkspection with baselines
  quieter; bands for the emphasized/hovered series only, or a toggle.

## 9. Constraints and open decisions (do not invent; decide explicitly and log)

- Offline, no dependencies, no CDN; fonts only self-hosted under `fonts/` if typeset chooses a face.
- Same seed ⇒ identical results; the UI must not perturb the model (no extra RNG draws, no
  reordering of agent steps).
- Colour vocabulary is fixed (theme.js); new emphasis uses weight, size, opacity, outline or motion.
- **Open:** whether Experiments should offer the canonical headless results (`results/E1.csv`…
  `E6.csv`, 10 reps × 200 docs, served from the project root) as a "load published results"
  option for the presentation, instead of re-running small samples live. *(assumed useful;
  needs the team's decision; never mix the two without labelling which is shown)*
- **Open:** whether the no-skill line is drawn for every metric (F1, PR-AUC; workload has no
  chance level) and how its value is derived from the run's forgery rate rather than hard-coded.
- **Open:** whether the receipt legend becomes progressive (symbols explained as they appear) or
  stays a static key.

## 10. Orchestrator decisions on the open items (2026-12-07)

The team asked for the full design lifecycle to run without stopping, so the Orchestrator decided
these. They are recorded here, and the team can reverse them:

1. **Saved results in Experiments: yes.** Add a source switch: *Saved results* (the committed
   `results/E*.csv`, 10 reps × 200 docs, the numbers in RESULTS.md) and *Run live* (current
   behaviour). The plot title always states which source and sample size is shown. The default
   is *Saved results*, so the presentation shows the real numbers instantly.
2. **No-skill reference line: yes for F1 and PR-AUC, none for workload.** Derive it from the run's
   forgery rate p: PR-AUC chance = p, F1 of "flag everything" = 2p / (1 + p). Label it on the plot.
3. **Receipt legend: static key that responds to the receipt.** It stays a complete key, but entries
   whose symbol is not yet on the receipt are dimmed and light up as they appear. No hidden content.

## Direction contract (stage 5c)

THESIS: the receipt is a sheet under inspection. The forged word is the fault: agents put measured marks on words, the adjudicator boxes the words it flags in tangerine and numbers them, and the report reads as the sheet's revision schedule. Refuses the category default: a dashboard of equal white cards around a picture.

OWN-WORLD: docket cream page, one carbon-violet stage panel (16px) holding a light drawing well with flat thermal paper; tangerine only on fault boxes, numbered deltas, ground truth and HIGH RISK; ink-ruled sheet rows, a square hairline title block and plot boxes, ink pill buttons, ink underline tabs; Mona Sans wide for titles and the score, JetBrains Mono capitals for keys and every model value; no shadows.

STORY: the audience watches agents mark words on the receipt, sees one number on the boxed word, its margin row and its report finding, and reads the verdict in the title block: "the picture, the font and the arithmetic all pointed at 36.5, so it went to review".

FIRST VIEWPORT: site header (wordmark + ABM tag, nav pill track), view tabs, one-row toolbar (Demo with a tangerine delta, Go the ink primary). Left 60%: the carbon stage with mono corner meta, white narration, the receipt filling the drawing well, its key beneath. Right: Agent pipeline discs over the title block (score figure, tier word, thresholds), then the Audit report. Beats 0-7 all visible at 1366x768.

FORM: Inspection Sheet (ReDez Revision Sheet, adapted), code-led, Operate. seed: none (pinned): "Take inspiration from the design of ReDez" ... "a world derived from ReDez's "Revision Sheet": cream paper, ink-violet fixed regions, tangerine fault marks (60-30-10), Mona Sans (variable, wide display) + JetBrains Mono labels and values, hairline-measured boxes, numbered revision deltas, ink-ruled sheet rows instead of cards, ink pill buttons, flat (no shadows)." Signature move: the numbered delta tying a boxed word, its margin row and its report finding. Motion grammar: marks arrive over 450ms and the stamp presses on once (420ms), exponential ease-out, with reduced-motion paths.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
