# Stage 2c: Design pass (Orchestrator, with the `impeccable` design skill)

**When:** after the UI Coder finished, at the same time as the Reviewer (who was kept out of the UI files).
**Method:** the design skill's init step wrote `PRODUCT.md` (users: the team running the model and
presenting it live). The pass then critiqued screenshots of the real demo states (headless Chrome,
1366×768 and 1920×1080), fixed the findings and checked the result again. Mode: *Operate*. A tool
that has to read clearly on a projector, so the aim is precision and clear priority, not decoration.

## Findings and changes
| # | Finding (from screenshots) | Change |
|---|---|---|
| 1 | Receipt (the demo's subject) got ~⅓ of the width; receipt text ≈ 11 px, unreadable on a projector | Live view is now 2 columns (receipt 1.3fr, pipeline + report 1fr). Parameters moved to a full-width row below. Receipt text ≈ 16 px at 1366×768 |
| 2 | "Monitors" was a 3×3 grid of identical tiles (tick, done, truth…); the pipeline, the model's core idea, was a thin strip | Replaced with an **Agent pipeline** stepper: 4 steps on a rail, each with a live note of the evidence it produced. Below it a verdict (large document score + tier badge + thresholds). Bookkeeping moved to one meta line |
| 3 | Audit report was a monospace wall of text, reasons joined by semicolons | Each flagged word is now a finding card: the word, fused p, modality chips, and one row per evidence item with its id. Icons use the same shapes and colours as the markers on the receipt |
| 4 | No order of importance in the toolbar: Setup was primary although the model is already set up on load; Demo used a one-off peach colour | Order follows the demo flow: Demo → **Go** (primary) → Step → Step document → Setup. Demo uses the app's blue family |
| 5 | Collapsed parameter groups left tall empty grid cells | Parameter panel uses CSS columns; collapsed groups stay short |
| 6 | "(likely OCR misread) (likely misread)" printed twice | Label added only when the reason does not already say it |

Design detector (`impeccable detect`): no findings on the changed files.

## Observed during the pass (handed to the Reviewer/Tester)
After a 200-document benchmark, review workload was 52 % (inkspection) to 100 % (rules-only), and
the forged-amount demo receipt reached only REVIEW, because its rule failures were marked
"likely OCR misread". Both depend on the calibration and misread-guard issues the Reviewer is
investigating.
