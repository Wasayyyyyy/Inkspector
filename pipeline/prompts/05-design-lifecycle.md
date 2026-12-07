# Stage 5: Design lifecycle with the `impeccable` skill (shared brief for every 5x agent)

The team asked for the UI to be made properly by running **every impeccable design command in
chronological order**. Each 5x agent runs a fixed slice of the order below, in sequence. Agents
run one after another, because they all edit the same files.

| # | Stage agent | Commands, in order |
|---|---|---|
| 5a | Foundations | `init` (already done: PRODUCT.md) → `document` → `extract` → `shape` |
| 5b | Evaluation | `critique` → `audit` (this is the backlog for every later stage) |
| 5c | Structure | `layout` → `typeset` → `colorize` |
| 5d | Fix | `clarify` → `onboard` → `adapt` → `harden` → `optimize` |
| 5e | Enhance & refine | `animate` → `delight` → `distill` → `quieter` or `bolder` (whichever the critique calls for, or neither, with the reason) → `overdrive` |
| 5f | Finish | `polish` → final `audit` + re-`critique` and a score comparison with 5b |

Excluded: `craft` (deprecated alias), `live` / `generate` (interactive: the user picks variants in a
browser), `pin` / `hooks` / `doctor` / `foundations` (utilities, not design passes).

## How to run a command

- Skill base: `C:\Users\Imad Baig\.claude\skills\impeccable`. Read its `SKILL.md`, then
  `reference/<command>.md` for each command you run. Read `reference/craft-floor.md` before your
  first UI edit. The launcher is `"/c/Users/Imad Baig/.claude/skills/impeccable/scripts/impeccable"`
  (run it from Bash with cwd = project root). Run `impeccable context --target index.html` **once**
  at the start of your stage.
- Follow each reference's own steps. Where a reference asks the user a question, you have no
  answer channel: infer from PRODUCT.md, DESIGN.md (once it exists) and this brief, label the
  assumption in your log, and continue. Where a reference says to spawn a sub-agent (e.g. critique's
  assessment), do so.
- A command that finds nothing worth changing is a valid result: record "no change" and why.
  Don't invent work to look busy, and don't undo an earlier stage's deliberate decision without
  stating why.

## The product and its constraints (binding)

- Read `PRODUCT.md` and (after 5a) `DESIGN.md`. Mode: **Operate**. The surfaces are a live
  classroom demo on a projector (1366×768 and 1920×1080) and a working tool for the two students.
- The demo story (ARCHITECTURE §15.5) must work: Demo: forged amount → Go → vision agents sweep
  line by line → evidence attaches to words → logic agents fire → adjudicator sets the tier →
  audit report. Don't break it.
- Files you may edit: `index.html`, `css/`, `src/ui/`, `DESIGN.md`, `.impeccable/`, `docs/design/`.
  **Never edit `src/sim/`, `tests/`, or the experiment/sim scripts.** The simulation is reviewed
  and frozen. No npm dependencies, no CDN. Fonts may be self-hosted under `fonts/` (the
  launcher's `font-fetch` verb) if typeset decides on a face; the app must work offline.
- Keep the system colours/dashes/markers in `src/ui/theme.js` consistent across every plot.
  Respect `prefers-reduced-motion`.

## Verifying

- The app is served at `http://localhost:8080/`. If it isn't reachable, start it with
  `node scripts/serve.mjs` in the background.
- `node scripts/capture.mjs <outDir> <WxH> <steps.json>` drives headless Chrome and saves
  screenshots. Ready-made step files: `docs/design/steps/demo.json` (Demo → Go → mid-sweep shot →
  finished shot) and `docs/design/steps/bench.json` (benchmark → params → plots → experiments tab).
  Write more step files as needed. Capture to `docs/design/shots/<your stage id>/` at **both**
  1366x768 and 1920x1080, then look at the PNGs.
- Before finishing: `for f in src/ui/*.js; do node --check "$f"; done`, `node --test tests/`
  (must stay green), and `impeccable detect --json <changed UI files>`.

## Log

Write `pipeline/logs/05<x>-<name>.md`. For each command: what the reference asked for, what you
found (with screenshot paths), what you changed (file and summary), or "no change" with the reason.
Your final reply: under 200 words, each command's result in one line each.

---

## Revision 1 (user direction, 2026-12-07): ReDez world + landing → explanation → app

Two instructions from the team arrived after 5b, and they supersede the 5c–5f rows above:

1. **"Take inspiration from the design of ReDez"** (the team's own project; local clone at
   `C:\Users\Imad Baig\ReDez`, design system in its `DESIGN.md` and `PRODUCT.md`). This is a
   **redesign**: Inkspection's current look ("Evidence Desk" in DESIGN.md) is replaced by a world
   derived from ReDez's "Revision Sheet": cream paper, ink-violet *fixed* regions, tangerine *fault*
   marks (60-30-10), Mona Sans (variable, wide display) + JetBrains Mono labels and values,
   hairline-measured boxes, numbered revision deltas, ink-ruled sheet rows instead of cards, ink
   pill buttons, flat (no shadows). It is a strong fit: Inkspection marks forged words on a receipt the
   way ReDez marks revisions on a drawing sheet. **Adapt it, don't clone it:** Inkspection keeps its
   own name and product truth; it does not reuse ReDez's wordmark, stage characters or copy.
   Data colours (system series, evidence modalities) must stay colour-blind safe and distinguishable
   from the tangerine *fault* colour; if the old Okabe–Ito series clash with the new world, re-derive
   them and keep colour + dash + marker redundancy. Self-host fonts under `fonts/` with the
   launcher's `font-fetch` verb (offline requirement).
2. **"Make sure there's a landing, explanation and then use."** The site becomes three pages:
   - `index.html`: **landing** (mode *Persuade*: what Inkspection-ABM is, the research question,
     the one-line result, a path into the explanation and the app);
   - `explain.html`: **explanation** (mode *Read*: the agents, the pipeline phases, word-level
     corroboration, the baselines, the experiments and their results from `docs/RESULTS.md`, and the
     limits; figures may reuse `results/figures/*.svg`);
   - `app.html`: **the app** (mode *Operate*: the current Live model + Experiments UI, moved here).
   Shared header/nav across all three. Results quoted on the landing/explanation must match
   `docs/RESULTS.md` exactly. No invented claims.

### Revised stage order (supersedes 5c–5f)
| # | Stage agent | Commands |
|---|---|---|
| 5c | World | redesign via `reference/new-work.md` + `new-work-world.md` (ReDez as the reference world) → new DESIGN.md, fonts, tokens; move the app to `app.html` and restyle it; then `layout` → `typeset` → `colorize` on the app (5b backlog items) |
| 5d | Pages | `shape` + build `index.html` (landing) and `explain.html` (explanation) in the new world, per `new-work.md` |
| 5e | Fix | `clarify` → `onboard` → `adapt` → `harden` → `optimize` across all three pages |
| 5f | Enhance & refine | `animate` → `delight` → `distill` → `bolder` (critique called for it at the convergence moment) → `overdrive` |
| 5g | Finish | `polish` → final `audit` + re-`critique` against the 5b baseline (26/40, 15/20) |

Verification URLs change: the app is `http://localhost:8080/app.html`; pass it as the 4th argument
of `scripts/capture.mjs`. Landing is `/`, explanation `/explain.html`.
Stage 5c (old Structure) was stopped partway through; its partial edits may be in `src/ui/` (it was
working on `experiments-tab.js`). Inspect and keep or finish anything sound, and revert anything half-done.

---

## Revision 2 (user direction, 2026-12-07): branding system with logos + `animate`

The team asked for **a branding system with logos** and invoked **`/impeccable animate`**.

- New stage **5c-brand** runs **in parallel with 5c World**. It owns only `brand/`, `BRAND.md` and
  `brand.html` (a brand sheet page). It must not edit `DESIGN.md`, `index.html`, `app.html`, `css/`
  or `src/ui/`: 5c World owns those. 5d integrates the logo into the pages.
- Its `animate` scope: the logo's motion only (a landing intro that plays once, and an optional
  working/progress state). It follows `reference/animate.md`, honours prefers-reduced-motion, and
  ships as CSS/SVG with no libraries.
- The full-UI `animate` pass stays in 5f, after the pages exist, and must reuse the brand motion
  tokens (durations, easing) that 5c-brand defines in BRAND.md.

Updated order: 5c World ∥ 5c-brand → 5d Pages (uses the brand) → 5e Fix → 5f Enhance (animate…) → 5g Finish.
