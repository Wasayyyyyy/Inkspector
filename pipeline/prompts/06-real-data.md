# Stage 6: Real receipt data ("Find it again!") — task for the local session

**Team decision (2026-12-08):** build the model on a real receipt dataset. No Pakistani receipt
dataset was found on Kaggle, so the team chose **Find it again!** (ICDAR 2023, L3i, La Rochelle):
988 scanned receipts from SROIE (Malaysia) with real forgeries annotated per entity. Chosen option:
**real receipt contents + real forgery mix; the clue signals stay simulated.** The cloud session
could not download it (no network), so this stage runs locally.

## 1. Get the data
- Dataset page: https://l3i-share.univ-lr.fr/2023Finditagain/index.html (the paper:
  "Receipt Dataset for Document Forgery Detection", ICDAR 2023). SROIE is also on Kaggle
  (`urbikn/sroie-datasetv2`), but only Find it again! has the forgery annotations.
- **Check the licence first** and write it into `data/README.md`. If it forbids redistribution,
  commit only the derived JSON (or nothing) and put the raw files in `.gitignore`.
- Put raw files under `data/findit2/` (images are not needed; only transcriptions and annotations).
  The team downloads and unzips it themselves: `data/findit2.zip` → `data/findit2/` (git-ignored).
- Layout: `train/`, `val/`, `test/` with `receiptN.png` + `receiptN.txt` (transcription); top-level
  `train.txt`, `val.txt`, `test.txt` list files with labels (forged or not, digital/handwritten annotation).
- Forgery annotations are VIA-style JSON: `filename`, `size`, `regions[]` with `shape_attributes`
  (rect x, y, width, height) and `region_attributes` (`Modified area`, `Entity type`, `Original area`),
  plus `file_attributes` (`Software used`, `Comment`). **Skip regions with `Original area: yes`**:
  they mark copied original content, not modifications.
- Use the dataset's own train/val/test split: templates from train+val feed calibration, test feeds the
  test receipts.

## 2. Convert (new script, not part of the sim)
`scripts/import-findit.mjs` → `data/receipts.json`, one entry per receipt:
`{ id, split, vendor, date, items: [{label, cents}], subtotal, tax, total, cash, change, forged, edits: [{entity, type}] }`
- Map annotated entity types to the model's kinds: total/amount → `amount-edit` (or `consistent-edit`
  when several linked amounts were changed together), date → `date-edit`, company/vendor → `vendor-edit`.
  Log anything that does not map, with counts.
- Amounts in cents (RM). Keep missing fields as null; the generator must cope.
- Drop or truncate receipts that do not fit the receipt canvas (WORLD is 40 × 50 cells; the current
  generator uses ≤ 13 lines). Report how many were dropped and why.
- Print summary stats: receipts kept, forged share, edit-type mix, items per receipt.

## 3. Generator (src/sim/document.js — edit with care)
- `generateDocument(rng, params)`: pick a receipt **template** from `receipts.json` with the seeded
  `rng` (keep same seed ⇒ same results). Use its vendor, date, item labels and amounts. Recompute
  subtotal/tax/total/change only where the source is missing them, so the arithmetic rules still apply.
- `injectForgery`: draw the forgery type from the **empirical mix** in the dataset instead of the fixed
  50/20/15 weights (keep `forgeryRate` as the slider; document the new default).
- Keep `generateSignals` unchanged: pixel/typography/OCR clues stay synthetic. Say so everywhere.
- Load `receipts.json` in Node (fs) and in the browser (fetch before boot) without breaking the
  "core has no DOM" rule: pass the template list in via params or an init function.
- Train/validation separation: calibration receipts come from a different subset of templates than
  test receipts.

## 4. Re-run and re-write
- `node --test tests/*.js` (update tests that assumed the old generator; never weaken a check).
- `node scripts/run-experiments.mjs E1 E2 E3 E4 E5 E6 --reps 10 --docs 200`, then
  `node scripts/plot-results.mjs`. Update `docs/RESULTS.md` with the new numbers.
- Update every page that quotes results so it matches RESULTS.md exactly: `results.html` (tables in
  the technical detail and the takeaways), `index.html` ("About 2× better…" line), `explain.html`
  (forgery mix, "about 30 % forged"), and the receipts drawn on the landing fan (use real vendors /
  items from the dataset).
- Add a "Data" section to `explain.html`: plain line first ("Receipts come from 988 real scanned
  receipts…"), source, licence and preprocessing in the technical detail.

## Do not
- Claim real-image accuracy: the clues are still simulated.
- Mix old and new results on any page.
