# Inkspection-ABM
## An Agent-Based Simulation of Multimodal Document Fraud Detection in NetLogo

**Course:** Agent-Based Modeling | **Team:** Abdul Wasay (FA23-BAI-043), Muhammad Taha (FA23-BAI-055)
**Source project:** Inkspection (Computer Vision semester project, COMSATS Wah)

---

## 1. Purpose and Scope

### 1.1 What this model is
Inkspection (the CV project) detects forged receipts by cross-checking **pixel**, **typographic**, and **semantic** evidence on the same words. **Inkspection-ABM** reproduces this *architecture* as an agent-based simulation: each Inkspection agent becomes a NetLogo agent, and a "document" becomes a grid of word-agents.

### 1.2 What this model is NOT
NetLogo does not run real ELA/OCR on images. Pixel and OCR behavior is **abstracted into numeric signals** on each word. This is a model of the *decision architecture*, not of image forensics. The real system is the Python/FastAPI implementation.

### 1.3 Research question (hypothesis)
> Under what conditions does cross-modal corroboration (pixel + typography + semantics on the same word) detect forgery better than any single-modality detector?

Conditions varied: pixel-trace strength, OCR error rate, share of "harmless artifacts" (stamps, folds), and whether the forger keeps arithmetic consistent.

---

## 2. Mapping: Inkspection to NetLogo

| Inkspection component | NetLogo element | Type |
|---|---|---|
| Receipt image | Patch grid (document canvas) | World |
| Word on receipt | `words` | Turtle breed (static) |
| Orchestrator Agent | `orchestrators` (1 agent) | Turtle breed |
| Vision Forensic Agent | `vision-agents` | Turtle breed (mobile) |
| OCR & Layout Agent | `ocr-agents` | Turtle breed (mobile) |
| Semantic Logic Agent | `logic-agents` | Turtle breed |
| Adjudicator Agent | `adjudicators` (1 agent) | Turtle breed |
| Evidence item | `evidence` | Turtle breed |
| Evidence to word reference | `evidence-links` | Link breed |
| Forged region | `tampered?` flag on a word | Ground truth |
| Pipeline phases 1-4 | `phase` global + `go` state machine | Control |
| Baselines | 4 extra scores per word and document | Metrics |

---

## 3. System Overview

```
                    ┌─────────────────────────────────┐
  setup  ─────────► │  PHASE 1: Orchestrator          │
                    │  generate doc, inject forgery,  │
                    │  schedule agents                │
                    └───────────────┬─────────────────┘
                                    │
              ┌─────────────────────┴──────────────────────┐
              ▼                                            ▼
   ┌────────────────────────┐                 ┌────────────────────────┐
   │ PHASE 2a: Vision       │                 │ PHASE 2b: OCR & Layout │
   │ agents walk the page,  │                 │ agents read words, add │
   │ sample pixel signals   │                 │ typography evidence    │
   └───────────┬────────────┘                 └───────────┬────────────┘
               │                                          ▼
               │                              ┌────────────────────────┐
               │                              │ PHASE 3: Semantic Logic│
               │                              │ validates arithmetic   │
               │                              └───────────┬────────────┘
               └──────────────────┬───────────────────────┘
                                  ▼
                    ┌─────────────────────────────────┐
                    │ PHASE 4: Adjudicator            │
                    │ fuse + corroborate + calibrate  │
                    │ → fraud score, tier, report     │
                    └───────────────┬─────────────────┘
                                    ▼
                         Metrics + baselines + plots
```

---

## 4. The World (Document Canvas)

- World size: `max-pxcor = 39`, `max-pycor = 49` (a tall receipt, patch size about 10).
- Each receipt **line** occupies one row band. Words are placed left to right.
- Patches carry a **pixel-signal layer** (used by Vision agents):

```netlogo
patches-own [
  noise-level      ; local noise residual (abstraction of noise analysis)
  ela-level        ; abstraction of error-level analysis
  comp-grid-shift  ; JPEG grid misalignment (0 = consistent)
  whiteout?        ; true if a digital whiteout was applied here
]
```

Patch colors can display a heatmap (toggle: ELA, noise, grid, final suspicion map), which mirrors the Case-view layers of the web app.

### 4.1 Receipt template (generated in `setup`)
```
Line 1      : vendor name
Line 2      : date
Lines 3..k  : item  ........  price
Then        : SUBTOTAL, TAX, TOTAL, CASH, CHANGE
```
Rules hold in the clean document: `sum(items) = subtotal`, `subtotal + tax = total`, `cash - total = change`.

---

## 5. Agent Definitions

### 5.1 Words (the "document content")

```netlogo
breed [words word]

words-own [
  kind            ; "vendor" "date" "item-price" "subtotal" "tax" "total" "cash" "change" "label"
  line-id         ; which receipt line
  true-value      ; value before any forgery
  shown-value     ; value currently on the page
  tampered?       ; GROUND TRUTH: was this word forged?
  forgery-type    ; "none" "amount-edit" "date-edit" "vendor-edit" "consistent-edit"
  artifact?       ; harmless stamp/fold on this word (a false-alarm source)

  ; --- pixel signals (set by Orchestrator, read by Vision agents) ---
  pix-noise       ; local noise inconsistency
  pix-ela         ; error-level response
  pix-grid        ; compression grid misalignment
  pix-copymove?   ; duplicated from elsewhere
  pix-whiteout?

  ; --- typography (measured by OCR agents) ---
  char-height  stroke-width  ink-darkness  spacing  baseline-offset

  ; --- OCR output ---
  ocr-conf        ; 0..1
  ocr-value       ; what OCR "read" (may be wrong)
]
```

### 5.2 Orchestrator (Phase 1)
- **Responsibility:** create the document, inject the forgery, run phases, isolate failures.
- Keeps a copy of `original-signals` (pixel layer) separate from normalized OCR input. This models the Inkspection rule: *normalization destroys forensic traces*.
- **Failure isolation:** with probability `agent-failure-rate`, an agent is disabled for the case. The pipeline continues with the remaining evidence (graceful degradation).

### 5.3 Vision Forensic Agents (Phase 2a)

```netlogo
breed [vision-agents vision-agent]
vision-agents-own [ check-type  scan-radius  findings ]
; check-type ∈ "ela" "noise" "jpeg-grid" "copy-move" "whiteout"
```

- 5 agents, one per check, **move across the page**, sampling patches in `scan-radius`.
- A word whose signal deviates from the **local median of its line** (z-score > `vision-z-threshold`) produces an **evidence item**.
- **Realism hooks:**
  - Forgery sets signals with strength `pixel-trace-strength` (0 = no trace, as after re-scan).
  - Harmless artifacts (`artifact?`) also raise signals, creating false positives.
  - Copy-move check ignores naturally repeated digits (small-token filter).

### 5.4 OCR & Layout Agents (Phase 2b)

```netlogo
breed [ocr-agents ocr-agent]
ocr-agents-own [ current-line  line-words ]
```

- One agent per line (or a few agents sweeping lines).
- **OCR step:** `ocr-value = shown-value` with probability `1 - ocr-error-rate`; otherwise a digit is misread and `ocr-conf` is lowered.
- **Typography step:** compare each word with others **on its line**:
  `typo-score = max(|height z|, |stroke z|, |darkness z|, |baseline z|)`
  A thinner, darker, or raised number becomes typographic evidence.

### 5.5 Semantic Logic Agents (Phase 3)

```netlogo
breed [logic-agents logic-agent]
logic-agents-own [ rule-name  involved-words  passed? ]
```

One agent per rule:

| Rule | Check |
|---|---|
| R1 | line items sum to subtotal |
| R2 | subtotal + tax = total |
| R3 | cash - total = change |
| R4 | date is valid |
| R5 | number formats consistent |

- Works on **`ocr-value`**, not on ground truth.
- Each failed rule links to the exact words involved.
- **OCR-misread guard:** if the involved words have `ocr-conf < ocr-conf-min`, the failure is labeled *likely misread*, and its weight is reduced.

### 5.6 Evidence items

```netlogo
breed [evidence ev]
evidence-own [
  source       ; "vision-ela" "vision-noise" ... "typography" "semantic-R1" ...
  target-word  ; the word it refers to
  score        ; 0..1
  reason       ; plain-language text
]
```
Every evidence item is linked to its word with a link (`evidence-link`). All later stages, including the report, refer to evidence by `who`.

### 5.7 Adjudicator (Phase 4)

For each word *w*:

```
s_pix   = max score of vision evidence on w
s_typo  = typography evidence on w
s_sem   = semantic evidence on w   (down-weighted if likely misread)

n_sig   = number of independent modalities with score > signal-threshold

raw(w)  = w_pix*s_pix + w_typo*s_typo + w_sem*s_sem
        + corroboration-bonus * (n_sig - 1)      when n_sig >= 2
        - isolation-penalty                      when n_sig = 1

p(w)    = 1 / (1 + exp(-(raw(w) - bias)))        ; logistic fusion
```

Document score and tier:

```
doc-score = 1 - Π (1 - p(w))          ; noisy-OR over words
tier = "High risk" if doc-score >= t_high
       "Review"    if doc-score >= t_review
       "Clear"     otherwise
```

- `t_review` is chosen on a **validation batch** to reach the target recall (e.g. 95%). This mirrors the validation split in the CV project.
- **Audit report:** template text listing each flagged word, its evidence ids, and reasons. No claim is made that lacks an evidence item.

---

## 6. Tick Schedule (State Machine)

```netlogo
to go
  if phase = 1 [ run-orchestrator       set phase 2  stop-or-continue ]
  if phase = 2 [ run-vision-agents  run-ocr-agents   set phase 3 ]
  if phase = 3 [ run-logic-agents       set phase 4 ]
  if phase = 4 [ run-adjudicator  compute-baselines  record-metrics  set phase 5 ]
  if phase = 5 [ next-document-or-stop ]
  tick
end
```

Phase 2 agents act in the same tick (parallel in the model). Vision agents move visibly across the page, which looks good in a live demo.

---

## 7. Baselines (computed on the same document)

| System | Score used |
|---|---|
| Classic ELA threshold | `pix-ela` only, thresholded |
| Vision-only | all vision evidence, no text |
| Rules-only | semantic rules only |
| Naive fusion | average of vision-only and rules-only, **no word alignment, no corroboration** |
| **Inkspection-ABM** | full fusion with corroboration |

All systems see identical documents and the same OCR noise.

---

## 8. Parameters (Sliders / Switches)

| Parameter | Range | Meaning |
|---|---|---|
| `n-documents` | 50-1000 | documents per run |
| `forgery-rate` | 0-0.5 | share of forged documents |
| `n-edits` | 1-3 | words edited per forged document |
| `consistent-edit-rate` | 0-1 | forger keeps arithmetic valid |
| `pixel-trace-strength` | 0-1 | forensic trace left by an edit |
| `artifact-rate` | 0-0.3 | harmless stamps/folds |
| `ocr-error-rate` | 0-0.2 | OCR misreads |
| `agent-failure-rate` | 0-0.3 | agent outage |
| `signal-threshold` | 0-1 | when a signal counts |
| `w-pix`, `w-typo`, `w-sem` | 0-2 | fusion weights |
| `corroboration-bonus` | 0-2 | cross-modal agreement bonus |
| `target-recall` | 0.8-0.99 | threshold calibration target |
| `show-layer` | chooser | None / ELA / Noise / Grid / Suspicion |

---

## 9. Metrics (Output)

Per system:
- Document level: accuracy, precision, recall, F1, ROC-AUC (optional), PR-AUC (primary)
- Localization: word-level precision, recall, F1
- Review workload at target recall (share of documents routed to human review)
- Latency proxy: evidence items created, ticks per document
- Calibration: expected calibration error (10 bins)

NetLogo implementation notes:
- Keep `tp, fp, tn, fn` globals per system.
- Store `(score, label)` lists to compute PR curves in a reporter, or export to CSV for plotting in Python.

**Plots / monitors in the interface:**
1. Running F1 per system (line plot)
2. Review workload per system (bar chart)
3. Catch matrix: forgery type × system (table via `output`)
4. Score distributions: forged vs clean documents (histogram)

---

## 10. Experiments (BehaviorSpace)

| # | Experiment | Sweep | Expected finding |
|---|---|---|---|
| E1 | Weak pixel traces | `pixel-trace-strength` 0 to 1 | Vision-only collapses at low values; semantics and typography keep Inkspection robust |
| E2 | Consistent forger | `consistent-edit-rate` 0 to 1 | Rules-only collapses; vision/typography carry detection |
| E3 | OCR noise | `ocr-error-rate` 0 to 0.2 | Rules-only false alarms rise; Inkspection's misread guard limits damage |
| E4 | Harmless artifacts | `artifact-rate` 0 to 0.3 | ELA false positives rise; corroboration filters isolated signals |
| E5 | Ablation | zero one of `w-pix/w-typo/w-sem/corroboration-bonus` | Shows each component's contribution |
| E6 | Agent failure | `agent-failure-rate` 0 to 0.3 | Graceful degradation vs. single-modality baselines |

Run each setting with 10+ repetitions and report means with confidence intervals.

---

## 11. Code Structure (single `.nlogo` file, sections)

```
extensions [ csv ]                 ; CSV export of results (optional: py for plots)
globals    [ phase doc-count  tp-* fp-* tn-* fn-*  score-lists ... ]
breed      [ words ] [ orchestrators ] [ vision-agents ] [ ocr-agents ]
           [ logic-agents ] [ adjudicators ] [ evidence ]
links-own / breeds as defined above

;; SETUP
to setup               ; clear, create world, init globals
to generate-document   ; build receipt, consistent totals
to inject-forgery      ; edit words, set pixel/typography signals

;; PIPELINE
to run-orchestrator
to run-vision-agents
to run-ocr-agents
to run-logic-agents
to run-adjudicator

;; EVALUATION
to compute-baselines
to record-metrics
to export-results      ; CSV for the report

;; VISUALS
to update-heatmap      ; layer toggle
to draw-report         ; shows audit report in an output widget
```

Skeleton of the corroboration step (the core idea):

```netlogo
to-report fused-prob [w]
  let sp  max-score-of w "vision"
  let st  max-score-of w "typography"
  let ss  max-score-of w "semantic"
  let n-sig length filter [s -> s > signal-threshold] (list sp st ss)
  let raw (w-pix * sp) + (w-typo * st) + (w-sem * ss)
  if n-sig >= 2 [ set raw raw + corroboration-bonus * (n-sig - 1) ]
  if n-sig = 1  [ set raw raw - isolation-penalty ]
  report 1 / (1 + exp (- (raw - bias)))
end
```

---

## 12. Interface Layout

```
┌───────────────────────────────┬────────────────────────┐
│  World view (receipt canvas)  │  Sliders & switches    │
│  words, moving agents,        │  (Section 8)           │
│  heatmap layers               │                        │
├───────────────────────────────┼────────────────────────┤
│  Plots: F1, workload,         │  Monitors: phase,      │
│  score histogram              │  doc-score, tier       │
├───────────────────────────────┴────────────────────────┤
│  Output box: audit report (evidence ids + reasons)     │
└────────────────────────────────────────────────────────┘
```

Buttons: `setup`, `go` (forever), `step-document`, `run-benchmark` (n documents), `export-results`.

---

## 13. Validation and Limitations

- **Verification:** unit-style checks with `n-documents = 1`: a clean doc must be `Clear`; a planted arithmetic error must trigger R1/R2/R3; pixel-trace 0 must produce no vision evidence.
- **Sanity:** the same random seed must reproduce identical results.
- **Limitations (state these in the presentation):**
  - Signals are synthetic, not from real images.
  - Results show how the architecture behaves under assumptions, not real-world accuracy.
  - Real-image evaluation (Find It Again! benchmark) belongs to the Python system.

---

## 14. Work Plan (1 day)

| Block | Task |
|---|---|
| 1 | World + word generation + consistent totals |
| 2 | Forgery injection + signal generation |
| 3 | Vision, OCR, Logic agents |
| 4 | Adjudicator + baselines |
| 5 | Metrics, plots, interface |
| 6 | BehaviorSpace runs (E1-E4) |
| 7 | Slides and rehearsal |

**Minimum viable demo if time is short:** Blocks 1-4 plus the F1 plot, and E1 only.

---

## 15. Presentation Talking Points

1. Problem: forged receipts pass OCR pipelines.
2. Gap: single-modality detectors miss what the other would catch.
3. Idea: agents cross-check evidence on the **same word**.
4. Model: show the agent mapping table (Section 2).
5. Live demo: forged amount → vision agent flags the patch, typography agent flags the thinner digits, logic agent flags the total, the Adjudicator raises the tier.
6. Results: E1 and E2 plots.
7. Limitations and link to the real CV system.
