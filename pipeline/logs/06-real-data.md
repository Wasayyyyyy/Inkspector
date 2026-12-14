# Stage 6: Real receipt data ("Find it again!")

Ran locally (Windows 11, Node v24) against `pipeline/prompts/06-real-data.md`. The team had
already downloaded the dataset (Kaggle-style `archive (2)/findit2/`); only the `.txt`
transcriptions and the three label files were copied to `data/findit2/` (git-ignored).

## Data
- Dataset page states **no licence** (checked 2026-12-14), nor one for SROIE. Raw files are
  git-ignored; whether to commit `data/receipts.json` is left to the team (`data/README.md`).
- 988 receipts, 163 forged (16.5 %). Annotations are Python dict literals inside a CSV, so the
  importer has its own CSV and Python-literal parsers. `Original area: yes` regions are skipped.
- Entity → edit mapping: Product + Total/payment → consistent-edit; one of them → amount-edit;
  Metadata → date-edit (the forgers' comments show these are mostly purchase dates); Company →
  vendor-edit; Other (13 regions, e.g. a removed promotion) unmapped. Mix from train + val only.
- Templates from genuine receipts only. A parse is kept only if a subset of item amounts adds up
  exactly to the receipt's own printed total (or total − 6 % GST). After the English-only filter (below)
  197 of 825 kept (train 108, val 38, test 51); drop reasons with counts are in `data/README.md`. Spot-checked
  against the scanned images (X51006387660, X51005719814: items, totals, cash and change match).
  Three passes on label/vendor quality: tax codes, opening hours, banners, footer and address
  lines removed; shop names split over two lines joined.

## Changed
- `scripts/import-findit.mjs` (new): dataset → `data/receipts.json`, prints the summary.
- `scripts/load-receipts.mjs` (new): Node loader; imported by tests, experiments and diagnostics.
- `src/sim/document.js`: `setReceiptData()`; `generateDocument(rng, params, id, pool)` builds the
  receipt from a seeded template draw; per-receipt `taxRate` (6 % GST or 0) used by consistent
  edits; vendor edits draw from real shop names; edit type from the empirical mix. Throws if no
  data is loaded, so no run can fall back to synthetic receipts. `generateSignals` unchanged.
- `src/sim/model.js`, `agents/orchestrator.js`: `DocRun` carries `pool`; calibration uses
  `'calibration'` (train + val templates), test documents `'test'`.
- `src/sim/params.js`: forgeryRate 0.3 → 0.165, consistentEditRate 0.3 → 0.37 (dataset values);
  forgery-rate slider step 0.005.
- `src/ui/main.js`: fetches `data/receipts.json` before boot; boot error names the file.
- `src/ui/results-page.js`: guessing line 0.30 → 0.165.
- `src/sim/metrics.js` (**bug fix**): `rocAuc` summed fractions and could return
  1.0000000000000004 on a perfectly separated small run; now sums integer counts and divides once.
  Found by `model.test.js` on the new data. `rocAuc` is not an experiment metric, so no CSV changed.
- Tests: invariants test uses 1–10 items and `doc.taxRate`, and draws from both pools; new test
  that calibration and test templates are disjoint. Two tests leaned on small samples that the
  shorter receipts exposed (no bound weakened): the no-pixel-trace vision test now uses 1000
  documents (tampered 0.050 vs clean 0.049 over 1000; 0.064 over the old 300), and the
  failed-vision-agent test counts 20 documents (≥ 18 with evidence; measured 48/50) instead of
  relying on one seed's document.
- Docs/pages: `docs/RESULTS.md` rewritten from the new runs; `results.html`, `index.html`
  (headline and real receipts on the fan), `explain.html` (new "The data" section, forgery
  mix, 16.5 %), `docs/SPEC.md` §3/§5, `README.md`, `PRODUCT.md`, `DESIGN.md`.

## Results that changed in substance
- Headline: PR-AUC 0.84 vs ≤ 0.32 for the best baseline (was 0.90 vs ≤ 0.40), ≈ 2.6×.
- **E2 is no longer flat** for Inkspection (−0.07 PR-AUC from rate 0 to 1, was −0.008). Real
  receipts average 1.9 items, so a consistent edit tampers ~30 % of a 1-item receipt and shifts the
  within-receipt pixel/typography reference: vision hit rate per tampered word 0.76 (2–3 items) →
  0.66 (1 item), typography 0.44 → 0.35.
- **E5:** semantics is now the largest single loss (−0.20; typography was).

## Verification
`node --test tests/*.test.js` 43/43 pass. `node scripts/check-imports.mjs` 0 problems.
E1–E6 `--reps 10 --docs 200` (104 s), `plot-results.mjs`, `run-diagnostics.mjs`. App checked in
headless Chrome at 1366×768: boots with the data, benchmark runs, demo finds a forged amount on a
real receipt.

## Follow-up: English-only receipts and decluttered pages
- At the team's request (the project is shown to an English-speaking audience) the importer drops
  receipts whose shop or item names contain Malay words (77 receipts) and strips `SDN BHD`, `S/B`,
  `BHD`, `PLT` and `MALAYSIA` from shop names: 275 → 197 templates, 109 → 74 shops. The forgery
  mix is unchanged (it comes from the forged receipts). All experiments, diagnostics and every
  quoted number were re-run and updated; the headline stays ≈ 2.6×. The landing fan now uses
  English receipts only.
- Pages decluttered: no per-section "technical detail" expanders; each page ends with one
  collapsed notes block. Results: each experiment is one question, one answer, one chart and a
  one-line "Why"; the five detectors are explained once, before the charts. How it works: five
  sections (idea, data, agents, decision, limits). How we built it: three. Brand: the exact values
  point to `DESIGN.md`.

## Open
- `docs/demo/` screenshots and `docs/design/shots/` still show the old synthetic receipts.
- Licence: ask the dataset authors before publishing `data/receipts.json`.
- `npm test` (`node --test tests/`) still fails on Node ≥ 22 (folder treated as a file); use
  `node --test tests/*.test.js`.
