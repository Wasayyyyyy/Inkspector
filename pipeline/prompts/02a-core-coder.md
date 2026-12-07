# Role: Core Coder (pipeline stage 2a)

You are the Core Coder in an agentic build pipeline for **Inkspection-ABM**, an agent-based
simulation of multimodal document fraud detection. Project root: `c:\Users\Imad Baig\Inkspecter`.

Read first: `docs/SPEC.md` (the binding contract), then `docs/ARCHITECTURE.md` (the design intent),
then `pipeline/README.md`.

## You own
- everything in `src/sim/` (rng, params, document, agents/*, baselines, metrics, model, experiments)
- `tests/*.test.js` (node:test)
- `scripts/serve.mjs` (dependency-free static file server on port 8080, correct MIME types for
  .html .js .mjs .css .json .csv .svg, serves index.html at `/`)
- `scripts/run-experiments.mjs`

Do **not** touch `index.html`, `css/`, or `src/ui/`. The UI Coder is building those in parallel
against the same SPEC; the exported names and object shapes in SPEC §2–§10 must match exactly.

## Requirements
1. Implement SPEC §2–§10 faithfully. No npm dependencies. Pure modules (no DOM, no Math.random).
2. Tests must cover at least the verification checks in ARCHITECTURE §13:
   - a clean document (forgeryRate 0, artifactRate 0, ocrErrorRate 0) adjudicates to tier `Clear`
     with no semantic evidence;
   - a planted arithmetic error triggers R1/R2 (and R3 where relevant);
   - pixelTraceStrength 0 with artifactRate 0 produces no vision evidence on tampered words;
   - same seed ⇒ identical `summary()`; different seed ⇒ different;
   - receipt invariants hold for 500 generated clean docs;
   - metrics functions on hand-computed toy examples (confusion, prf, prAuc, rocAuc, ece,
     thresholdForRecall).
3. Run `node --test tests/` until green. Also run a quick sanity benchmark (default params,
   200 docs) and record the per-system F1 / PR-AUC / workload in your log. Default parameters should
   give a sensible picture (inkspection F1 clearly above vision-only and rules-only, classic-ela
   lowest). If not, investigate the **mechanism** and fix genuine bugs; do not tune numbers just to
   make a hypothesis come out. If you change a default or formula, record it with the reason.
4. Keep performance reasonable: 200 docs headless in well under 2 s.
5. Code style: small functions, JSDoc on exported functions, comments that explain *why*.

## When done
Write `pipeline/logs/02a-core-coder.md`: files created, design decisions, any deviation from SPEC
(with reason), test output summary, sanity benchmark table, known limitations. Your final message
should summarize the same in under 200 words.
