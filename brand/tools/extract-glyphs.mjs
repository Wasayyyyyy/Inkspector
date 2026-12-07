// One-off tool (NOT a project dependency): converts the wordmark text to outlines so the logo SVGs
// do not depend on the font being installed. Run outside the project, in a scratch folder:
//   python -m venv venv && venv/Scripts/pip install fonttools brotli
//   venv/Scripts/python -c "from fontTools.ttLib import TTFont; from fontTools.varLib import instancer as I;
//     f=I.instantiateVariableFont(TTFont('fonts/mona-sans-latin.woff2'),{'wght':800,'wdth':122}); f.flavor=None; f.save('mona800w122.ttf');
//     g=I.instantiateVariableFont(TTFont('fonts/jetbrains-mono-latin.woff2'),{'wght':700}); g.flavor=None; g.save('jbm700.ttf')"
//   npm i fontkit@2 && node extract-glyphs.mjs mona800w122.ttf jbm700.ttf > brand/tools/glyphs.json
// Output: outlines at font-size 100, baseline y = 0, x from 0, kerning applied, tracking per brand.
import * as fontkit from 'fontkit';
const [monaFile, monoFile] = process.argv.slice(2);
const r = (n) => Math.round(n * 100) / 100;
function outline(file, text, trackEm) {
  const f = fontkit.openSync(file);
  const size = 100, s = size / f.unitsPerEm;
  const run = f.layout(text);
  let x = 0; const parts = [];
  for (let i = 0; i < run.glyphs.length; i++) {
    const g = run.glyphs[i], p = run.positions[i];
    const path = g.path.scale(s, -s).translate(x + p.xOffset * s, 0);
    parts.push(path.toSVG().replace(/-?\d+(\.\d+)?/g, (m) => String(r(Number(m)))));
    x += p.xAdvance * s + (i < run.glyphs.length - 1 ? trackEm * size : 0);
  }
  // ink bounds (left side bearing of first glyph, right edge of last)
  const bb = run.glyphs.map((g, i) => g.bbox);
  return { text, size, width: r(x), lsb: r(bb[0].minX * s), cap: r(f.capHeight * s), xHeight: r(f.xHeight * s), d: parts.join('') };
}
console.log(JSON.stringify({
  wordmark: outline(monaFile, 'Inkspection', -0.03), // Mona Sans 800, wdth 122, -0.03em
  tag: outline(monoFile, 'ABM', 0.08),               // JetBrains Mono 700, +0.08em
}, null, 1));
