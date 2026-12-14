---
name: Inkspection-ABM
description: Every receipt is a sheet under inspection. The forged word is the fault, boxed in tangerine and numbered with a revision delta; evidence sits in measured hairline marks; the adjudicator's verdict sits in a title block. Colour is split 60-30-10 - docket cream paper, carbon-violet fixed regions, tangerine fault marks.
colors:
  cream: "#f8f4ec"
  sheet: "#ffffff"
  sand: "#efe6d6"
  well: "#efe8dc"
  fixed: "#25223d"
  fixed-deep: "#17152b"
  on-fixed: "#ffffff"
  on-fixed-muted: "#c9c5d8"
  fault: "#f46a0c"
  fault-ink: "#a6410e"
  fault-soft: "#ffe6d2"
  ink: "#1b1930"
  ink-hover: "#34314f"
  muted: "#5c586b"
  rule: "#d8d0c2"
  grid: "#ebe4d8"
  butter: "#fff0b8"
  amber-ink: "#7d4600"
  mint: "#ddede4"
  green-ink: "#1c6b43"
  thermal-paper: "#fffdf8"
  thermal-ink: "#2a2833"
  chart-axis: "#8f8778"
  system-classic-ela: "#8f897c"
  system-classic-ela-text: "#6b665c"
  system-vision-only: "#1a63b8"
  system-vision-only-text: "#1a5aa6"
  system-rules-only: "#00705a"
  system-rules-only-text: "#00664f"
  system-naive-fusion: "#a88bd0"
  system-naive-fusion-text: "#7656a6"
  system-inkspection: "#25223d"
  modality-vision: "#1a63b8"
  modality-typography: "#c2489a"
  modality-semantic: "#00705a"
  histogram-clean: "#6b6680"
typography:
  display:
    fontFamily: "Mona Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.6rem"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.03em"
    fontVariation: "'wdth' 118"
  wordmark:
    fontFamily: "Mona Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.3rem"
    fontWeight: 800
    letterSpacing: "-0.03em"
    fontVariation: "'wdth' 122"
  figure:
    fontFamily: "Mona Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.3rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontVariation: "'wdth' 120"
    fontFeature: "tnum"
  title:
    fontFamily: "Mona Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.3rem"
    fontWeight: 750
    lineHeight: 1.1
    letterSpacing: "-0.02em"
    fontVariation: "'wdth' 118"
  lead:
    fontFamily: "Mona Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 450
    lineHeight: 1.4
  body:
    fontFamily: "Mona Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  control:
    fontFamily: "Mona Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 600
  small:
    fontFamily: "Mona Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "JetBrains Mono, ui-monospace, Cascadia Mono, Consolas, monospace"
    fontSize: "0.8rem"
    fontWeight: 500
    letterSpacing: "0.06em"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, Cascadia Mono, Consolas, monospace"
    fontSize: "0.9rem"
    fontWeight: 500
    fontFeature: "tnum"
rounded:
  measure: "0px"
  hairline: "2px"
  mark: "4px"
  well: "10px"
  panel: "16px"
  pill: "999px"
spacing:
  s1: "4px"
  s2: "8px"
  s3: "12px"
  s4: "16px"
  s5: "20px"
  s6: "24px"
  s8: "32px"
  header-h: "52px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-fixed}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "8px 18px"
    height: "38px"
  button-primary-hover:
    backgroundColor: "{colors.ink-hover}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "8px 18px"
    height: "38px"
  button-secondary-hover:
    backgroundColor: "{colors.sheet}"
  button-pressed:
    backgroundColor: "{colors.sand}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
  button-small:
    rounded: "{rounded.pill}"
    padding: "4px 13px"
    height: "30px"
  site-nav-item-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-fixed}"
    rounded: "{rounded.pill}"
    padding: "5px 14px"
  tab-active:
    textColor: "{colors.ink}"
    padding: "12px 2px 9px"
  field:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.well}"
    padding: "5px 10px"
    height: "34px"
  stage-panel:
    backgroundColor: "{colors.fixed}"
    textColor: "{colors.on-fixed}"
    rounded: "{rounded.panel}"
    padding: "12px 16px"
  drawing-well:
    backgroundColor: "{colors.well}"
    textColor: "{colors.ink}"
    rounded: "{rounded.well}"
  sheet-row:
    backgroundColor: "transparent"
    rounded: "{rounded.measure}"
    padding: "8px 0 0"
  title-block:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.measure}"
    padding: "8px 12px"
  plot-box:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.measure}"
    padding: "12px"
  tier-high-risk:
    backgroundColor: "{colors.fault}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "5px 13px"
  tier-review:
    backgroundColor: "{colors.butter}"
    textColor: "{colors.amber-ink}"
    rounded: "{rounded.pill}"
    padding: "5px 13px"
  tier-clear:
    backgroundColor: "{colors.mint}"
    textColor: "{colors.green-ink}"
    rounded: "{rounded.pill}"
    padding: "5px 13px"
  revision-delta:
    backgroundColor: "{colors.fault}"
    textColor: "{colors.ink}"
    width: "24px"
    height: "21px"
  finding-selected:
    backgroundColor: "{colors.sand}"
    textColor: "{colors.ink}"
    rounded: "{rounded.measure}"
  word-chip:
    backgroundColor: "{colors.thermal-paper}"
    textColor: "{colors.ink}"
    typography: "{typography.mono}"
    rounded: "{rounded.measure}"
    padding: "0 6px"
  modality-chip:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "2px 10px 2px 7px"
  tooltip:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-fixed}"
    rounded: "{rounded.well}"
    padding: "8px 12px"
---

# Design System: Inkspection-ABM

## Overview

**Creative North Star: "The Inspection Sheet"**

Every receipt Inkspection reads is a sheet under inspection, set out the way a drawing sheet is marked up under revision. The receipt is the drawing: thermal paper laid flat on a light drawing well, inside the one carbon-violet panel of the screen. Each word an agent touches gets a hairline measured box; each word the adjudicator flags gets a tangerine fault box, and its numbered **revision delta** leads that word's row of evidence marks in the margin; the same number leads its finding in the audit report, which reads as the sheet's revision schedule. The adjudicator's verdict sits in a **title block**: a square ink-ruled box with mono keys over wide figures. The forged word is the fault; the fault is the only thing on the sheet that is tangerine.

The world is derived from the team's ReDez "Revision Sheet" (cream paper, ink-violet fixed regions, tangerine fault marks, Mona Sans + JetBrains Mono, hairline measured boxes, numbered deltas, ink-ruled rows, ink pill buttons, flat). It is adapted, not cloned: Inkspection keeps its own name, wordmark, copy and product truth, and maps the vocabulary onto its own subject (fault = forged word, delta = finding number, title block = verdict, fixed = the stage and the system under study). It replaces the earlier "Evidence Desk" world (serif headings, ledger blue, white cards, amber focus, Okabe–Ito data colours).

Colour follows 60-30-10: cream and white paper are the 60; carbon violet owns whole regions as the 30 (the receipt stage panel, and the Inkspection series as the fixed reference line in every chart); tangerine is the 10 (fault boxes, deltas, ground truth, the HIGH RISK tier, the suspicion wash). Light only: the app is projected in a lit classroom and read at a desk by day, where a cream sheet keeps the most contrast and the least glare.

**Key Characteristics:**
- One variable grotesk (Mona Sans, wdth 75–125) for titles and interface; JetBrains Mono for labels and every value the model produced.
- The receipt stage is the one colour panel; everything else is ink-ruled sheet rows on cream.
- Measuring things are square (word boxes, title block, plot boxes, paper outline); colour blocks are rounded (stage 16px, wells and fields 10px); pressed and counted things are pills (buttons, tabs, tier words, chips).
- Flat: no shadows anywhere, including the receipt.
- Every colour-coded datum has a second channel (dash, marker, shape, hollowness, word).

## Colors

Ink on docket cream, carbon in one whole region, tangerine only as marks.

### Primary
- **Carbon** (`fixed`, #25223d; white text 15.3:1): the fixed colour, the 30. The receipt stage panel; the vision sweep band (the running state); the Inkspection series in every chart (the solid, heaviest line every baseline is read against); the catch-table tint; the focus ring (2px, 3px offset; white inside the carbon panel). **Deep Carbon** (`fixed-deep`) is its darker step.

### Secondary
- **Tangerine** (`fault`, #f46a0c; ink text on it 5.6:1; 2.8:1 as a mark on cream): the fault, as fill or outline only, never small text. The adjudicator's fault box round a flagged word (square, 1.5px), the revision delta, the dashed ground-truth box, the HIGH RISK tier fill, the suspicion heatmap wash, the delta in the Demo button (the demo receipt carries a forgery).
- **Tangerine Ink** (`fault-ink`, #a6410e; 5.7:1 on cream): tangerine as text: the FORGED label, the HIGH RISK stamp border, boot errors.
- **Tangerine Wash** (`fault-soft`): ground of error notes.

### Tertiary (status washes, always with a word and an icon)
- **Butter** (`butter`) with **Amber Ink**: the REVIEW tier (waiting for a person), the selected word's highlight on the receipt, text selection.
- **Mint** (`mint`) with **Green Ink**: the CLEAR tier.

### Neutral
- **Ink** (`ink`, #1b1930): all text, primary buttons, the rule opening every sheet row, the title block box, every selection (selected tab underline, current site page, running pipeline disc, selected finding outline, switch track).
- **Docket Cream** (`cream`): page ground. **White** (`sheet`): fields, plot boxes, the site-nav track. **Sand** (`sand`): pressed Go, selected finding ground, failed-agent fills. **Drawing Well** (`well`): the light sheet inside the stage that holds the receipt and its key.
- **Graphite** (`muted`, 6.3:1 on cream): secondary text, labels, notes, inactive tabs. **Rule** and **Grid**: light dividers inside a section and chart gridlines.
- **Thermal Paper** / **Thermal Ink**: the receipt itself; paper also fills the hollow (misread) markers and the word chip in a finding.

### Data: systems (theme.js `SYSTEM_STYLE`)
Re-derived for this world: none sits close to tangerine (OKLab distance ≥ 0.096 under protan-, deutan- and tritanopia, Machado 2009), and each keeps a dash and a marker.

| System | Colour | Dash | Marker | Width | Why this colour |
|---|---|---|---|---|---|
| Classic ELA | `system-classic-ela` graphite | dotted 2·3 | diamond | 2 | the oldest, plainest detector |
| Vision only | `system-vision-only` blue | dashed 7·4 | triangle | 2 | wears the pixel modality's colour |
| Rules only | `system-rules-only` green | dash-dot 10·3·2·3 | square | 2 | wears the semantic modality's colour |
| Naive fusion | `system-naive-fusion` pale violet | dashed 4·4 | cross | 2.25 | the unfixed cousin of fusion |
| **Inkspection** | `system-inkspection` carbon | solid | circle | 3.5 | the fixed reference |

Each system has a `text` variant (≥ 5.7:1 on white) for direct labels.

### Data: evidence modalities (theme.js `MODALITY_STYLE`)
- **Vision (pixel)** blue, circle. **Typography** magenta, square. **Semantic rule** green, triangle. Hollow (paper fill, coloured stroke) = likely OCR misread. Short names in the report: Pixel, Type, Rule.

### Named Rules
**The 60-30-10 Rule.** Paper about 60% of a screen, carbon about 30% (the stage), tangerine about 10% and only as marks. Neither tints chrome, rows or navigation.

**The Tangerine Is The Fault Rule.** Tangerine marks exactly one idea: something on the receipt is (or is judged) forged. Never focus, selection, an action or decoration. As text it is always `fault-ink`.

**The Ink Selects Rule.** Where you are and what you picked is shown in ink: underline, filled pill, filled disc, ink outline.

**The Fixed Reference Rule.** Inkspection is drawn in carbon, the world's fixed colour: the system under study is the line every baseline is measured against. No baseline is drawn darker or thicker.

**The One Source Rule.** Data colours live only in `src/ui/theme.js` and reach CSS as `--sys-*`, `--mod-*`, `--paper`, `--key-clean` (set by `applyThemeVars()`). Chrome colours live only in `css/site.css`; canvas mirrors (`INK`, `INK_MUTED`, `FIXED`, `FAULT`, `FAULT_INK`, `RULE`, `GRID`) are marked in both files.

**The Redundant Encoding Rule.** No series, evidence type or state is told apart by colour alone: systems carry dash + marker, modalities shape, misreads hollowness, doubtful rule fires a dashed outline and "?", flagged words a delta number, ground truth a dashed box and the word FORGED, tiers an icon and a word.

## Typography

**Display / Interface Font:** Mona Sans (variable, wdth 75–125, wght 200–900), self-hosted in `fonts/`
**Label / Data Font:** JetBrains Mono (variable wght), self-hosted in `fonts/`

**Character:** one grotesk carries the whole sheet, wide and heavy where it names or measures (titles, the score, the stamp), plain at normal width where it is interface; small mono capitals are the notes written on the sheet. No serif in this world.

### Hierarchy (rem of a 15px root, `html { font-size: 15px }`; 16.5px from 1700px)
- **Display** (800, wdth 118, 2.6rem): page headlines on the landing and explanation pages.
- **Wordmark** (800, wdth 122, 1.3rem) beside the mono **ABM** tag in a square hairline box.
- **Figure** (800, wdth 120, 2.3rem, tabular): the document score in the title block; the tier stamp on the receipt.
- **Title** (750, wdth 118, 1.3rem, -0.02em): section titles (Agent pipeline, Audit report, Parameters, Results so far, experiment title).
- **Lead** (450, 1.125rem, 1.4): the narration line on the stage; the flagged word chip.
- **Body** (400–650, 1rem, 1.5): controls, buttons, report, step names.
- **Control** (600, 0.95rem): toolbar buttons only, so the demo-order toolbar stays one row at 1366px.
- **Small** (0.9rem): supporting text: pipeline notes, evidence rows, parameter help, legends, chart captions. The floor for anything an audience reads.
- **Label** (JetBrains Mono 500, 0.8rem = 12px, 0.06em, uppercase): title-block keys, stage corner meta, table heads. Nothing is set below 12px.
- **Mono** (JetBrains Mono 500–700): receipt words (canvas, at 1.12 cells), evidence ids, scores, thresholds, parameter values, chart ticks.
- **Charts** scale with the canvas: 12–14px on the live plots, 14–17px on the experiment chart; ticks in mono, names in Mona Sans.

### Named Rules
**The One Grotesk Rule.** Hierarchy comes from width, weight and size of Mona Sans, never a second display face.

**The Mono Means Measured Rule.** Mono only for values the model or a tool produced and for sheet notes in capitals; prose explaining a value stays in Mona Sans.

**The Tabular Numerals Rule.** `tabular-nums` on body; live numbers never shift sideways.

## Layout

A sticky site header (52px, ruled in ink): wordmark left, the site nav pill track right (Overview · How it works · App), shared by all three pages. On `app.html` the view tabs (Live model / Experiments) sit under it as an ink-underlined tab row.

**Live model:** a sticky toolbar strip in demo order (Demo → Go → Step → Step document → Setup, speed, pause after each document; Run benchmark and Export CSV pushed right), one row at 1366px; while a benchmark runs its progress replaces the pace controls in the same row. Below it a two-column grid: the carbon **stage** (1.5fr) and a side column (min 400px). The stage holds corner meta (mono, receipt # · lines · seed), the heatmap select and the ground-truth switch, the narration line (white, lead size), and the drawing well with the receipt canvas and its key. The side column stacks the Agent pipeline row (four discs, then the title block) and the Audit report row, which scrolls. Both columns fill `100vh − 132px` (min 540px), so beats 0–7 of the demo fit a 1366×768 projector without scrolling. Parameters (CSS columns 260px wide) and Results so far (2×2 plot boxes, 4 across from 1680px) follow as sheet rows.

**Experiments:** a form column (270–330px: source toggle, experiment, live-only settings, Run / Download CSV, status) beside the result: title naming source and sample size, legend, the chart in a plot box filling the viewport height, and the data table disclosure.

Spacing runs on a 4px base (`--s1`…`--s8`: 4, 8, 12, 16, 20, 24, 32). Breakpoints: 1700px raises the root to 16.5px; 1680px puts plots 4 across; 1180px narrows the stage ratio; 820px stacks everything.

## Elevation & Depth

Flat. No box-shadow anywhere, the receipt included: it is a drawing laid on the well, outlined with a hairline (ink at 45%). Depth is paper and region: cream page, carbon stage, light well, white plot boxes. The tooltip is an ink block, flat. Sticky header and toolbar sit on opaque cream with an ink or rule line beneath, never a shadow.

### Named Rules
**The Flat Sheet Rule.** No shadows, no rotation on any surface; the tier stamp on the receipt is square and untilted.

## Shapes

Three families, never mixed. **Measuring things are square (0 radius):** word boxes on the receipt, the paper outline, the title block, plot boxes, the finding's word chip, the ABM tag, sheet rows. **Colour blocks are rounded:** the stage panel 16px, the drawing well, fields and the tooltip 10px. **Pressed and counted things are pills or discs:** buttons, the site-nav track and its items, the source toggle, tier words, modality chips, pipeline discs, logic-agent pills on the receipt. The revision delta is the one triangle.

## Components

### Buttons
Ink pills. Primary (Go, Run, the placeholder's Open the app): ink fill, white text, hover ink-hover. Secondary: transparent with ink outline; hover fills white. Pressed Go (running, relabelled Pause): sand fill, ink outline. Press gives way to 97%. Disabled: dashed outline, graphite text. Demo carries a small tangerine delta: the receipt it prints is forged. Small: 30px, 0.9rem.

### Site header and tabs
The wordmark is Inky's head (cap, tangerine antenna bulb, googly eyes, smile) followed by "Inkspection". The old square ABM tag was removed (2026-12-08).
Wordmark + ABM tag; nav pill track on white with a rule border, the current page a filled ink pill. View tabs: graphite text, ink on hover with a rule underline, the selected tab ink 700 with a 3px ink underline (`tablist`, roving tabindex).

### Fields and switches
Selects and number inputs: white, 1px ink, 10px radius, carbon outline on hover. Switch: 34×20 pill track with an ink outline, ink knob; on = ink track, white knob. Inside the stage the switch inverts (white track, carbon knob). Range inputs use `accent-color: ink`.

### The stage (signature)
Carbon panel, 16px radius. Corner meta in mono capitals (on-fixed-muted), tools right, narration in white at lead size, then the drawing well (10px radius) holding the canvas and, under a rule, the receipt key.

### Receipt canvas (signature)
- **Paper:** thermal white, hairline edge, torn zig-zag bottom, no shadow. Words in thermal ink, JetBrains Mono 600; labels left, amounts right.
- **Vision agents:** blue discs with a white ring and white mono letter (E ELA, N noise, G grid, C copy-move, W whiteout) riding in the blank row above the line they scan, under a carbon sweep band with a 1px carbon rule. Failed: sand disc with a graphite slash.
- **OCR agents:** magenta squares in the left gutter, hollow until the line is read. Failed: sand box with an X.
- **Logic agents:** R1–R5 pills under the paper. Idle graphite outline; phase 3 ink outline; passed "R1 ok" green outline; fired on a credible reading: filled green "R2 !"; fired only on likely misreads: hollow, dashed green "R2 ?"; failed: "off" on sand.
- **Evidence:** a hairline measured box round any word with evidence; marks in the right margin on the word's own row, in modality colour and shape, sized by score, hollow when likely misread, more than fit as "+n". One hairline leader joins word and marks: straight for the last word on a line, otherwise along the blank row below, so it never crosses a word. Marks arrive over 450ms (exponential ease-out).
- **Flagged words (phase 4):** a square 1.5px tangerine fault box; the word's margin row is led by its numbered delta, which matches its finding in the report.
- **Selected word:** butter fill with a 2px ink box.
- **Ground truth:** a dashed tangerine box and FORGED in tangerine-ink mono at receipt-word size (left of the word, or above it when the line has no room).
- **Heatmaps:** suspicion as a tangerine wash (0.05 + 0.35·p); pixel layers as a blue wash.
- **Tier stamp:** a square block in the tier's wash with a tier-ink border, the tier word in Mona Sans 800 and SCORE in mono, pressed on once (scale 1.25 → 1, 420ms, exponential), untilted.
- Reduced motion: positions jump, marks appear at full size, the stamp does not scale.

### Agent pipeline
Four 31px discs on a rule: idle cream with a rule ring and graphite mono number; running filled ink with a white number, name 750; done ink ring with a drawn check. Notes in small text.

### Title block (signature)
A `dl` in a 1px ink box with ink dividers: DOCUMENT SCORE (label) over the figure; TIER over a status word (wash pill + icon + word: HIGH RISK tangerine/ink with an alert triangle, REVIEW butter/amber ink with a magnifier, CLEAR mint/green ink with a check; pending is a graphite clock and "Pending"); THRESHOLDS in mono (Review ≥ t, calibrated/default; High risk ≥ t).

### Audit report (revision schedule)
A lede line, then findings as ruled rows: the numbered delta, the word in a square tangerine-outlined mono chip at lead size, `p` in mono, modality chips (pill, 12% modality wash on white, modality border, drawn shape icon; dashed and hollow when every item of that modality is a likely misread), then one row per evidence item (shape icon, mono `ev n`, reason). Hover white; selected sand with an ink outline, which highlights the word on the receipt. The raw evidence table folds under "Evidence collected (n)" with mono capital heads.

### Charts
Hand-drawn canvas inside square white plot boxes (1px hairline). Grid in `grid`, axis `chart-axis`, ticks in mono, axis names and direct end labels in Mona Sans (labels in each system's text colour, nudged apart). Experiment charts add 95% CI bands at low opacity. The score histogram draws forged as filled carbon bars and clean as dashed graphite-violet outlines, with dotted ink threshold markers. Empty states print their message on a white label so no gridline strikes through it.

### Tables
Mono capital heads over an ink rule, rows divided by rule lines, numbers right-aligned in mono. The catch-rate table tints cells in carbon scaled to the table's own observed range (0–20%), with each row's best rate set heavier.

### Experiments source toggle
A two-way pill toggle on a white track with an ink outline (Saved results / Run live); the selected option is a filled ink pill. The plot title always names the source and sample size.

### Inky, the inspector (signature character)
A small carbon-violet robot in an inspector's cap with googly eyes, pink cheeks, a docket tag on its chest and a magnifier (`src/ui/inspector.js`, `css/inky.css`). In the app it sits in the drawing well's top-right corner and acts out the phase: blinks and breathes when idle, sweeps the magnifier while the vision agents scan, looks up and pulses its antenna during the logic checks, then reacts to the tier (hop for Clear, head tilt and raised brow for Review, shake and tangerine antenna flash for High risk). Its antenna light carries the phase or tier colour; tangerine appears only on High risk (and on the landing's "hello"). It is a caption: it reads the model and never changes it, and it is `aria-hidden` because the narration line says the same thing. Reduced motion keeps every pose and drops the loops.

### Landing hero (index.html)
Kinetic headline: each letter of "Spot the forged word." starts as a receipt-mark icon (pixel dot, type square, rule triangle, numbered delta, magnifier, receipt, stamp, fault box), the icons pop in left to right, then each turns into its letter; "forged" is then boxed in tangerine. The hero line arrives word by word with the three modalities as tilted sticker pills. Below, five thermal receipts are dealt into a fan (it opens wider on hover), the middle one carrying a boxed forged total (157.20 on a real TEO HENG STATIONERY receipt; all five are real receipts from `data/receipts.json`) and a REVIEW stamp, and Inky stands on the headline's last word (mirrored, glass turned towards the boxed "forged"), follows the pointer with its eyes and says hello. Results quoted here match RESULTS.md §9 and are labelled synthetic.

## Do's and Don'ts

### Do:
- **Do** keep tangerine for the fault only: fault boxes, deltas, ground truth, HIGH RISK, the suspicion wash.
- **Do** box measured things square with a hairline, and number every flagged word with its delta in both the margin and the report.
- **Do** open sections with a 1px ink rule instead of a card.
- **Do** draw every plot, legend or key from `SYSTEM_STYLE` / `MODALITY_STYLE` / `TIER_STYLE` in `src/ui/theme.js`.
- **Do** keep Inkspection the only solid, carbon, heaviest line in any comparison chart.
- **Do** set every value the model produced in JetBrains Mono with tabular figures.
- **Do** pair every status with a word and an icon.
- **Do** keep the toolbar in demo order and on one row at 1366px.

### Don't:
- **Don't** set small text in tangerine, or use tangerine for focus, selection or actions.
- **Don't** add shadows or rotation to any surface, the receipt and stamp included.
- **Don't** use white rounded cards for sections, or round a box that measures.
- **Don't** bring back the serif, ledger blue or the Okabe–Ito orange/vermillion series (they collide with the fault colour).
- **Don't** reuse ReDez's wordmark, R mark, stage characters or copy.
- **Don't** put a data colour on a control, or colour navigation with anything but ink.
- **Don't** animate without a reduced-motion path; nothing loops for decoration.
