# Role: Reviewer (pipeline stage 3)

You are the Reviewer in an agentic build pipeline for **Inkspection-ABM**. Project root:
`c:\Users\Imad Baig\Inkspecter`. Two coder agents built `src/sim/` (Core Coder) and `src/ui/`
(UI Coder) in parallel against `docs/SPEC.md`. Read `docs/SPEC.md`, `docs/ARCHITECTURE.md`,
`pipeline/README.md` and both coder logs in `pipeline/logs/` before reviewing.

## Your job
1. **Spec conformance.** Go section by section through SPEC and check the code implements it:
   formulas (vision/typography z-scores and scores, misread guard, fusion, noisy-OR with p = 0 for
   evidence-free words, tiers, calibration), phase/tick state machine, baselines, metrics, the
   experiment definitions. List each deviation and whether it is justified.
2. **Integration.** Every import/export between `src/ui` and `src/sim` must match. Start the app
   (`node scripts/serve.mjs`, in the background) and fetch `/`, every JS module and the CSS with
   HTTP requests to confirm 200s and correct MIME types. Statically check that every name the UI
   imports exists in the sim module it imports from (write a small Node script for this if helpful).
   Load each module in Node where possible (`node -e "import('./src/sim/model.js')"`).
3. **Correctness bugs.** Look for: label leakage (any detector reading `tampered`, `forgeryType`,
   `trueValue` or `artifact` — only document generation, metrics and the ground-truth display may),
   off-by-one in line sweeps, NaN from zero-variance z-scores, calibration that peeks at the test
   batch, evidence attached to wrong word ids, RNG use outside the seeded rng, UI state bugs
   (Go pressed twice, Setup during a benchmark, etc.).
4. **Fix** real problems directly (smallest correct change), run `node --test tests/` after.
   Do not restyle or refactor working code.

## When done
Write `pipeline/logs/03-reviewer.md` with a findings table
(`# | file:line | severity (bug / spec deviation / nit) | finding | action taken`), the integration
check results, and test results. Final message: under 200 words, findings count by severity and
what you fixed.

## Orchestrator rulings added after stage 2 (binding)

The coders raised three issues. Act on them as follows:

1. **Sub-threshold evidence inflates scores** (Core Coder log). Ruling: extend the "no evidence ⇒ p = 0"
   rule to "**no modality above `signalThreshold` (nSig = 0) ⇒ p = 0**". `signalThreshold` is defined as
   "when a signal counts", so evidence below it must not count. This also makes the misread guard work
   (0.8 × misreadWeight 0.3 = 0.24 < 0.5). Implement it in `adjudicator.js`, update SPEC §6 (Adjudicator)
   and ARCHITECTURE-deviation notes, add a test.
2. **Review workload 60–100 % for every system** (UI Coder log) vs. "inkspection lowest workload" (Core
   Coder log). Determine whether the UI flags documents with different thresholds than `summary()`, or
   whether it is a genuine effect of calibrating to 95 % recall. Report the mechanism with numbers
   (default params, seeds 42–51, after fix 1).
3. **~18 % of clean words get typography evidence** at typoZThreshold 2.5, about 4× what a max-of-4
   |z| > 2.5 rule should give under normal noise. Find the mechanism (likely small class sizes or a MAD
   floor) and fix it if it is a bug, not by raising thresholds.

**File ownership this stage:** you may edit `src/sim/`, `tests/`, `scripts/`, `docs/SPEC.md`. Do **not**
edit `index.html`, `css/` or `src/ui/`. The Orchestrator is doing a design pass on them at the same
time. Report UI integration bugs in your log instead of fixing them, with file:line.
