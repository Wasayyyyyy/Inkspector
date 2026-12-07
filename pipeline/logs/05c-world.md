# Stage 5c: World, then layout → typeset → colorize, plus Inky and the landing hero

Continued in a cloud session after the local session hit its usage limit. The impeccable skill and
the ReDez clone live on the team's PC, so this part ran by hand against the 5b backlog and the
surface brief; captures used headless Chrome on Linux (a temporary copy of `scripts/capture.mjs`
with the Linux Chrome path; the script itself is unchanged).

## State found
The World redesign was already in place (Inspection Sheet DESIGN.md, self-hosted Mona Sans and
JetBrains Mono, app moved to `app.html`, saved/live source switch, re-derived data colours).
Most layout/typeset/colorize backlog items were already addressed by it:
- Typeset: a DOM scan at 1366×768 found no text under 12px except the 9.5px "E" inside the legend's
  agent icon (a glyph inside a symbol, not reading text).
- Colorize: R-badges are outlined, the Rule chip is hollow/dashed when doubtful, the wordmark is ink on cream.

## Changed
- `receipt-view.js`: canvas text floors raised: vision-agent letters 8 → 10px, rule badges 8 → 11px.
- `main.js`: benchmark status shortened so it never truncates in the toolbar ("120 / 200 docs",
  "Done · 200 docs · calibrated"; full sentence in the title and the narration).
- **Inky, the inspector** (team request, 2026-12-07: "make an inspector, cute inspector AI thingy and
  animate it"): `src/ui/inspector.js`, `css/inky.css`, wired in `main.js` (`updateInky`). See DESIGN.md.
- **Landing hero** (`index.html`, `css/landing.css`, `src/ui/landing.js`), from the team's motion
  reference (kinetic type assembling from icons, sticker words, a dealt card fan, a googly-eyed
  character). This takes part of 5d's landing work early.

## Verification
`node --check` on all `src/ui/*.js`; `node --test tests/*.js` 42/42 pass. Captures:
`docs/design/shots/05c-inky/` (app at both sizes, all six Inky poses) and
`docs/design/shots/05c-landing/` (icons → letters → final, pointer tracking) at 1366×768 and 1920×1080.
Note: `npm test` (`node --test tests/`) fails on Node 22 because it treats the folder as a file;
`node --test tests/*.js` works. Not changed here (package.json scripts are outside this stage's files).

## Site pages (team request: "make em"; then "every page: technical detail hidden and optional, simple to scan")
Nav is now Overview · How it works · Results · App on every page; footer links to How we built it and Brand.
Every reading page follows one pattern: numbered sheet row → one-line takeaway → a short plain
paragraph or a picture → a closed **"Show the technical detail"** disclosure holding formulas, tables,
CIs and parameter names. The landing's result line was reworded to plain words for the same reason.
- `explain.html` (How it works): question, receipt, agents (4 phases), when clues agree (corroborated vs
  isolated word), the competitors, what it isn't. Technical detail from ARCHITECTURE §5–7, SPEC §6 changes.
- `results.html`: the short answer (RESULTS.md §9), E1–E6 each with a takeaway, one PR-AUC chart drawn
  from `results/E*.csv` with the app's chart code and colours plus a "guessing 0.30" line, and the
  RESULTS.md tables verbatim in the detail. "How to read this" carries metric definitions and setup.
- `process.html` (How we built it): the build pipeline, who did what, what the review caught, our part.
- `brand.html`: wordmark, 60-30-10 colour, type, marks and stamps, chart lines, Inky's six poses, do/don't.
- Shared: `css/pages.css`, `css/brand.css`, `src/ui/page.js` (theme vars, Inky guides with pointer-following
  eyes, rows that fade in on scroll; reduced motion shows everything still), `src/ui/results-page.js`.
- `charts.js`: `lineChart` takes an optional `reference: { y, label }` (dotted ink line with a label on a
  white chip). This is backlog item F8's no-skill line; the app's Experiments tab does not use it yet (5e).
Captures: `docs/design/shots/05c-pages/`.

## Pakistani receipts (team request, 2026-12-08)
`src/sim/document.js`: vendor and item names are now Pakistani (Anarkali Mart, Shifa Pharmacy, Dera Tikka
House, Urdu Bazar Books…; Atta 5kg, Chini, Ande 12, Kinnow, Biryani, Register…) and the tax line reads
"GST 8%". Every new name has exactly the length of the one it replaced, so word widths and the random
stream are unchanged. Verified: `node --test tests/*.js` 42/42, and a full re-run of E1–E6 (10 reps ×
200 docs) reproduced `results/E1.csv`–`E6.csv` **byte for byte** (only the timestamp in summary.json
differed; reverted). Amounts and the 8 % rate are unchanged for the same reason. The landing fan uses
the same names.
