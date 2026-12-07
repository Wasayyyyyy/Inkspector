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
  character). This takes part of 5d's landing work early; `explain.html` is still to be built (5d),
  so the "How it works" link is not live yet.

## Verification
`node --check` on all `src/ui/*.js`; `node --test tests/*.js` 42/42 pass. Captures:
`docs/design/shots/05c-inky/` (app at both sizes, all six Inky poses) and
`docs/design/shots/05c-landing/` (icons → letters → final, pointer tracking) at 1366×768 and 1920×1080.
Note: `npm test` (`node --test tests/`) fails on Node 22 because it treats the folder as a file;
`node --test tests/*.js` works. Not changed here (package.json scripts are outside this stage's files).
