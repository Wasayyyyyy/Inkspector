# Stage 5b: Evaluation (`critique` → `audit`)

**Setup.** Read the shared brief, 05a log, DESIGN.md (map via context), the surface brief incl. §10,
`SKILL.md`, `reference/critique.md` and `reference/audit.md`. Ran `impeccable context --target index.html`
once. Slug `index-html`. No `.impeccable/critique/ignore.md`, no earlier snapshot (first run).
New step file `docs/design/steps/states-05b.json` captures every demo state at both sizes into
`docs/design/shots/05b/`: `s00-load`, `s01-demo-printed`, `s02-sweep`, `s03-logic`, `s04-verdict`,
`s05-trace`, `s06-truth`, `s07-params-scrolled`, `s08-bench-running`, `s09-bench-plots`, `s10-full`,
`e00-empty`, `e01-running`, `e02-done`, `e03-metric-table` (each `-1366x768.png` / `-1920x1080.png`).

**No UI changes.** No P0 found, so nothing was fixed. No project file edited except the new step file,
the two reports and this log.

## 1. `critique`

- **Reference asked for:** two isolated sub-agents (A design review with critique-rubric.md; B detector +
  browser overlay), synthesis, P0–P3 findings with heuristics, persist snapshot, trend, questions.
- **Ran:** dual-agent. A = `a4eacbc668fcacd98` (read the rubric itself, viewed all 30 captures). B =
  `a6535d8d3b07d7a2c` (wrote its result to a scratch file and handed back only a pointer, so detector output
  did not enter synthesis before A finished). A's report carries a "degraded" banner because it was told it
  was a delegated run; the run as a whole is the sanctioned dual-agent path.
- **Detector (B):** CLI `detect --json index.html src/ui` exit 0, 2 advisories (theme.js:9 `#8a5a00` undocumented,
  theme.js:44 `#333`). URL scans: Live 1366 exit 2, 17 tiny-text + 1 low-contrast (`span.brand-sub` 4.1:1);
  Live 1920 exit 0; Experiments (`?tab=exp`) 1366 exit 2 (brand-sub), 1920 exit 0. Stragglers advisory. No false positives.
  Overlay skipped (no interactive browser tool; fallback = URL scans; no live-server started).
- **Score (baseline for 5f): 26/40, Acceptable.** H1 3 · H2 2 · H3 2 · H4 3 · H5 2 · H6 3 · H7 3 · H8 2 · H9 3 · H10 3.
- **Verdict:** specific at the core (receipt stage, agents, shape-coded evidence, stamp, ev-id traceability),
  generic at the edges (stock card/toolbar/chart frame; Experiments most interchangeable). Thesis "the word
  is the stage" is staged but not directed.
- **Parent verification:** F5 (main.js:629 ignores keys on buttons, so native Space re-clicks Demo) and F6
  (`highlightWordId` never reset on a new doc) confirmed in code. Capture artefact excluded: the "5 reps ×
  100 docs" hint in `e01/e02` is from setting `.value` without an input event.
- **Saved:** `.impeccable/critique/2026-12-07T18-01-24Z__index-html.md` (full report, 54 findings: P0 0 · P1 8 · P2 30 · P3 16). Trend: first run.
- **Questions skipped: delegated run** (no answer channel). Assumption for 5e: the critique calls for
  **bolder scoped to the convergence moment** (F1, F29) and quieter only for the CI wash, which is routed to distill (F7).

## 2. `audit`

- **Reference asked for:** 5 dimensions scored 0–4, integrity verdict, P0–P3 findings with location/impact/standard/command, patterns, positives.
- **Score: 15/20, Good.** A11y 3 · Performance 3 · Theming 3 · Responsive 3 · Integrity 3. Integrity **pass**.
- **Findings:** P0 0 · P1 2 (Space key, stale highlight) · P2 6 (live-region spam, wordmark contrast, sub-12px text at 1366,
  root step only ≥1700px, toolbar wrap on benchmark, CIs > 1) · P3 6 (literal font sizes, `#333`/`#8a5a00`,
  mouse-only tooltip, rAF loop never idles, stragglers, raw errors).
- **Positives:** one-source data colour; designed reduced-motion path (receipt-view.js:129-156); focus ring, roving tabs, landmarks; experiments yield per rep.
- **Saved:** `.impeccable/audit/2026-12-07T18-02-01Z__index-html.md`.

## Backlog for 5c–5f (merged critique + audit, by owner)

Evidence and full rows: the critique snapshot's All Findings table (F1–F49, D1–D5).

| Owner (stage) | P1 | P2 | P3 |
|---|---|---|---|
| layout (5c) | F3 receipt under-uses well (s04-*) | F25 agents cover words (s02-*), F37 progress wraps toolbar (s08-1366) | F42 chart height / empty left column (e02-1920) |
| typeset (5c) | F4 sub-12px supporting text (style.css:296,312,279) | F36 FORGED ~9px (s06-1366), F43 chart labels 12px, F47 chips 0.74rem (style.css:336), D1 param help 11.4px | literal rem sizes (audit) |
| colorize (5c) | — | F18 solid R-badges vs hollow evidence, F19 filled Rule chip, D2 wordmark 4.1:1 (index.html:15) | F33 uniform catch-table tint |
| clarify (5d) | F2 REVIEW unexplained (main.js:461-465), F8 no chance line (§10.2) | F9 code-id title/axis, F20 three names per modality, F21 raw stats, F22 "36.54", F24 p vs score, F27 legend (§10.3), F46 tier with no claim | F23, F34, F39, F40, F41, F45 |
| onboard (5d) | — | F30 load state points at Go, not Demo | — |
| adapt (5d) | — | root font step only ≥1700px (style.css:85) | mouse-only tooltip (main.js:566) |
| harden (5d) | F5 Space re-fires Demo (main.js:629), F6 stale highlight (main.js:535) | F10 CIs > 1, F11 low-rep warning, F12 running state, F14 cancel, F15 Setup wipes bench, F31 plots at 1 doc, F35 clean truth, F38 live-region spam | F13, F49, D5 |
| optimize (5d) | — | — | rAF loop never idles (main.js:259-278) |
| distill (5e) | F7 CI band wash (e02-*) | F17 raw table pre-phase-4, F28 toolbar weight | — |
| bolder (5e) | F1 convergence has no moment (s04, receipt-view.js ~322) | F29 done vs idle pipeline steps | — |
| polish (5f) | — | F16 pending verdict, F26 arc crosses row | F32, F44, F48, D3, D4 |

Also from brief §10 (decided, not yet built): saved-results source switch in Experiments (§10.1), owned by layout/clarify.
No animate, delight or overdrive findings: the convergence moment (F1) is the natural target for animate/overdrive in 5e.

## Verification

`node --check` / tests unaffected (no source edits). Sub-agent temp files in the session scratchpad only; no live-server started.
