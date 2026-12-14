# Receipt data

The simulation builds its receipts from real ones: the genuine receipts of **Find it again!**, a
receipt forgery dataset. Only the receipt *contents* (shop, date, items, amounts) and the *mix of
forgery types* come from the data. The pixel, typography and OCR clues the agents read are still
simulated (`src/sim/document.js`, `generateSignals`); nothing is measured on the receipt images.

## Source

- **Find it again!** Receipt Dataset for Document Forgery Detection. L3i, La Rochelle University.
  <https://l3i-share.univ-lr.fr/2023Finditagain/index.html>
- Paper: B. Martínez Tornés, T. Taburet, E. Boros, K. Rouis, P. Gomez-Krämer, N. Sidere,
  A. Doucet, V. Poulain d'Andecy. *Receipt Dataset for Document Forgery Detection.* ICDAR 2023
  (17th International Conference on Document Analysis and Recognition), San José, USA.
- 988 scanned receipts taken from **SROIE** (ICDAR 2019, Malaysian shops, amounts in RM); 163 of
  them were forged by hand (Paint, GIMP, …) and annotated per modified region.

## Licence

The dataset page states **no licence or terms of use** (checked 2026-12-14), and neither does it
state one for SROIE. Until the team confirms the terms with the authors:

- the raw dataset (`data/findit2/`, `findit2.zip`) is **not committed** (see `.gitignore`);
- `data/receipts.json` is a derived file (shop names, dates, item names and amounts of 197
  receipts, plus counts of forgery types). Whether to commit or publish it is the team's call.
- Cite the paper above wherever results from this model are shown.

## Rebuild

1. Download `findit2.zip` from the dataset page and unzip it so that `data/findit2/train.txt`,
   `val.txt`, `test.txt` and the folders `train/`, `val/`, `test/` exist. Only the `.txt`
   transcriptions are read; the `.png` images can be left out.
2. `node scripts/import-findit.mjs` → writes `data/receipts.json` and prints the summary below.
3. Optional, for the app's **Show scan** switch: `node scripts/copy-scans.mjs --from "<unzipped findit2 folder>"`
   copies the 197 template scans (≈ 150 MB) into `data/findit2/<split>/` (git-ignored, stays local).

## What the import does

- **Label files** (`<split>.txt`): CSV with `image, digital annotation, handwritten annotation,
  forged, forgery annotations`. The annotations are VIA-style Python dicts. Regions marked
  `Original area: yes` are copied original content, not modifications, and are skipped.
- **Forgery mix**: each forged receipt's annotated entity types map to the model's edit types:

  | Annotated entity | Model edit |
  |---|---|
  | Product and Total/payment both changed | `consistent-edit` (linked amounts kept in step) |
  | Product or Total/payment alone | `amount-edit` |
  | Metadata (mostly the purchase date) | `date-edit` |
  | Company | `vendor-edit` |
  | Other (e.g. a removed promotion line) | not mapped: 13 regions; 8 receipts have no mapped edit |

  The mix is counted on the **train + val** forged receipts only (127 mapped edits): amount
  36.2 %, consistent 21.3 %, date 35.4 %, vendor 7.1 %. The simulation draws amount / date /
  vendor in these proportions and upgrades an amount edit to a consistent edit with
  `consistentEditRate`, whose default is now **0.37** (27 of 73 amount edits). The default
  `forgeryRate` is now **0.165**, the dataset's forged share (163 / 988).
- **Templates**: only *genuine* receipts become templates (forged receipts were edited by the
  forgers). From the OCR transcription the import takes the shop name (a company-like line near
  the top), the first valid date, and the item lines. A receipt is kept only if the parse checks
  out: a subset of the item amounts must add up exactly to the receipt's own printed total (or to
  total − GST when 6 % GST is listed separately). Item names are the description lines of the
  item table, each paired with the nearest one above its amount. Cash and change are kept when
  printed and consistent with the total; otherwise the simulation draws cash (rounded up to
  RM 10/50/100).
- **English only**: a receipt is dropped when its shop name or any item name contains Malay
  words (`KEDAI`, `RESTORAN`, `PERNIAGAAN`, `MEE`, `NASI`, …), because the project is presented
  to an English-speaking audience. The legal suffixes `SDN BHD`, `S/B`, `BHD` and `PLT` and the word
  `MALAYSIA` are removed from shop names. Everything kept is still copied from the real receipt.
- **Canvas limits**: the receipt canvas is 40 columns, so shop names are cut to 36 characters and
  item names to 22; receipts with more than 10 items are dropped.

## Summary of the current `receipts.json`

| | |
|---|---|
| Receipts read | 988 (163 forged = 16.5 %, 825 genuine) |
| Templates kept | **197 of 825 genuine (23.9 %)**: train 108, val 38, test 51; 74 different shops |
| Items per template | 1: 101 · 2: 41 · 3: 43 · 4–9: 12 (mean 1.92) |
| With separate 6 % GST line | 11 (the rest are GST-inclusive or untaxed: shown as `TAX 0.00`) |
| With printed cash / change | 113 |

Genuine receipts dropped (628), by reason:

| Reason | Receipts |
|---|---|
| No item amount before the totals block (column layouts print all amounts after the labels) | 227 |
| Fewer item names than item amounts | 227 |
| Malay words in the shop or item names (English-only choice) | 77 |
| Item amounts do not add up to any printed total (discounts, quantities, OCR gaps) | 61 |
| No amounts after the totals block | 13 |
| No totals block | 10 |
| More than 10 items | 5 |
| No shop-name line (only address, date or footer lines at the top) | 8 |

**Split use.** Calibration (validation) receipts are drawn from the train + val templates, test
receipts from the test templates, so thresholds are never tuned on the receipts they are scored on.

**Known limits.** The parse is heuristic. Item names are printed as the shop printed them, often
abbreviated (`O.C JUMBO`, `OPP TAPE 1.5`); 8 of 197 receipts (4 %) have no item name with a
4-letter word, some of them product codes (`AOA1-ADI`) rather than descriptions. Tax codes, opening-hours
lines and banners (`SHOPPING HOURS`, `POSTED`) are filtered out; a shop name split over two
lines (`… TEA LEAF` / `SDN. BHD.`) is joined before the suffix is removed. A GST-inclusive receipt shows a `TAX 0.00` line. Every kept receipt's arithmetic matches the printed original.
