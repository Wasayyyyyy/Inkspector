# Stage 1: Orchestrator log

**Agent:** Claude (Opus 5.5) in Claude Code, acting as lead/orchestrator.
**Input:** `docs/ARCHITECTURE.md` (human design for a NetLogo model), the team's decision to deliver
a web app instead of NetLogo, and their request to build it with an agent pipeline.

## Decisions
| Decision | Reason |
|---|---|
| Plain JS ES modules, no framework or bundler, zero npm dependencies | Runs on any lab PC with a browser + Node; nothing to install; easy to read for grading. |
| Simulation core (`src/sim`) pure and DOM-free | The same code drives the live UI and the headless experiments (replaces NetLogo BehaviorSpace), and is unit-testable in Node. |
| Seeded RNG, `Math.random` banned in the core | ARCHITECTURE §13 requires same seed ⇒ identical results. |
| Separate `validation` RNG fork for threshold calibration | Calibrating on the test batch would leak; mirrors the validation split of the CV project. |
| Word with no evidence gets p = 0 in fusion | With the logistic fusion in ARCH §5.7, an evidence-free word gets sigmoid(−bias) ≈ 0.08; noisy-OR over ~30 words would then score every clean document ≈ 0.9. |
| Typography compared against same-class words in the doc, not only the same line | Receipt lines hold 1–2 words, so a per-line z-score is undefined. |
| Concrete signal model (SPEC §5.2) | ARCHITECTURE leaves signal distributions open; parallel coders need fixed numbers to stay consistent. |
| Same calibrated-to-target-recall threshold procedure for every system | A fair comparison: all systems are judged at the same operating point. |
| Two coders in parallel, coupled only by SPEC | Faster, and it tests whether the contract is precise enough; the Reviewer stage catches mismatches. |

## Outputs
`docs/SPEC.md`, `package.json`, folder layout, `pipeline/README.md`, `pipeline/prompts/*.md`.
