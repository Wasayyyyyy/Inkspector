// Records "demo runs" of the app as frame sequences for docs/demo/index.html.
// Requires the app to be served (npm start). Usage: node scripts/record-demo.mjs [WxH ...]
// Run A: the forged-amount demo, one frame per tick until the adjudicator has decided.
// Run B: a clean-receipt walk-through (seed chosen so the receipt is not forged).
// Run C: a 200-document benchmark and its result plots.
// Run D: experiment E3 (OCR noise) in the Experiments tab.
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sizes = process.argv.slice(2).length ? process.argv.slice(2) : ['1366x768', '1920x1080'];
const out = join(root, 'docs', 'demo');
mkdirSync(out, { recursive: true });

const text = (sel) => `(document.querySelector('${sel}')?.textContent || '').trim()`;
const caption = `${text('#narration')}`;

function stepRun(prefix, setupEval, maxTicks) {
  const steps = [{ eval: setupEval, wait: 900 }, { shot: `${prefix}-00` }];
  for (let i = 1; i <= maxTicks; i++) {
    // Stop stepping once the adjudicator has decided, so a run ends on its verdict.
    steps.push({ eval: "document.querySelector('#m-tier .tier-badge') ? 0 : document.getElementById('btn-step').click()", wait: 700 });
    steps.push({ shot: `${prefix}-${String(i).padStart(2, '0')}` });
  }
  return steps;
}

// Scroll a long page in viewport-sized steps, one frame per step (max 10 frames).
const scrollRun = (prefix) => {
  const steps = [{ wait: 900 }, { shot: `${prefix}-00` }];
  for (let i = 1; i < 10; i++) {
    steps.push({ eval: `window.scrollBy(0, Math.round(window.innerHeight * 0.85))`, wait: 700 });
    steps.push({ shot: `${prefix}-${String(i).padStart(2, '0')}` });
  }
  return steps;
};

const runs = {
  L: { title: 'Landing page', page: '/', steps: scrollRun('L'), caption: 'scroll' },
  X: { title: 'How it works: the explanation page', page: '/explain.html', steps: scrollRun('X'), caption: 'scroll' },
  K: { title: 'Brand system: logos, lockups and motion', page: '/brand.html', steps: scrollRun('K'), caption: 'scroll' },
  A: { title: 'Forged amount: the full agent pipeline, tick by tick', page: '/app.html',
       steps: stepRun('A', "document.getElementById('btn-demo').click()", 20) },
  B: { title: 'A clean receipt: agents find little, adjudicator clears it', page: '/app.html',
       steps: stepRun('B', `(() => { const s = document.querySelector('#param-panel input[type=range]');
         const fr = [...document.querySelectorAll('#param-panel input')].find(i => (i.id||'').toLowerCase().includes('forgeryrate'));
         if (fr) { fr.value = 0; fr.dispatchEvent(new Event('input', { bubbles: true })); fr.dispatchEvent(new Event('change', { bubbles: true })); }
         document.getElementById('btn-setup').click(); })()`, 20) },
  C: { title: 'Benchmark: 200 receipts, five systems compared', page: '/app.html',
       steps: [
         { eval: "document.getElementById('btn-bench').click()", wait: 900 },
         { shot: 'C-00' },
         { waitFor: "document.getElementById('bench-wrap').hidden || /finished|done/i.test(document.getElementById('bench-status')?.textContent || '')", wait: 900 },
         { shot: 'C-01' },
         { eval: "window.scrollTo(0, document.querySelector('.plots').offsetTop - 70)", wait: 600 },
         { shot: 'C-02' },
       ] },
  D: { title: 'Experiment E3: OCR noise sweep with 95 % CI bands', page: '/app.html',
       steps: [
         { eval: "document.getElementById('tab-exp').click()", wait: 600 },
         { eval: `(() => { const s = document.getElementById('exp-select'); const o = [...s.options].find(o => o.value.startsWith('E3') || o.text.startsWith('E3'));
             if (o) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); }
             for (const [id, v] of [['exp-reps', 5], ['exp-docs', 100]]) { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }
             document.getElementById('exp-run').click(); })()`, wait: 1200 },
         { shot: 'D-00' },
         { waitFor: "!document.getElementById('exp-csv').disabled", wait: 900 },
         { shot: 'D-01' },
       ] },
};

const manifest = { recorded: new Date().toISOString(), sizes, runs: [] };
for (const size of sizes) {
  for (const [key, run] of Object.entries(runs)) {
    const dir = join(out, size, key);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    // capture.mjs logs captions via a final eval per shot; inject caption reads after each shot.
    const steps = [];
    for (const s of run.steps) {
      steps.push(s);
      const cap = run.caption === 'scroll'
        ? `([...document.querySelectorAll('h1, h2')].find((h) => { const r = h.getBoundingClientRect(); return r.top >= -40 && r.top < innerHeight * 0.6; })?.textContent || document.title).trim()`
        : caption;
      if (s.shot) steps.push({ eval: `JSON.stringify({ shot: '${s.shot}', caption: ${cap}, y: Math.round(scrollY) })` });
    }
    const stepsFile = join(dir, 'steps.json');
    writeFileSync(stepsFile, JSON.stringify(steps));
    const log = execFileSync(process.execPath, [join(root, 'scripts', 'capture.mjs'), dir, size, stepsFile, `http://localhost:8080${run.page}`], { encoding: 'utf8', timeout: 600000 });
    const captions = {};
    for (const line of log.split('\n')) {
      const m = /^eval→ (.*)$/.exec(line);
      if (!m) continue;
      try { const v = JSON.parse(JSON.parse(m[1])); if (v.shot) captions[v.shot] = v; } catch { /* not a caption line */ }
    }
    let frames = readdirSync(dir).filter((f) => f.endsWith('.png')).sort()
      .map((f) => { const c = captions[f.replace(`-${size}.png`, '')] || {}; return { src: `${size}/${key}/${f}`, caption: c.caption || '', y: c.y }; });
    // A scrolled page that has reached its bottom repeats the last frame: drop those.
    if (run.caption === 'scroll') {
      frames = frames.filter((f, i) => {
        if (i === 0 || f.y !== frames[i - 1].y) return true;
        rmSync(join(out, f.src)); return false;
      });
    }
    // Once the verdict is in, later frames repeat it; keep only the first of the trailing run.
    while (frames.length > 1 && frames.at(-1).caption === frames.at(-2).caption) {
      rmSync(join(out, frames.at(-1).src)); frames = frames.slice(0, -1);
    }
    manifest.runs.push({ key, size, title: run.title, frames });
    console.log(`${size} run ${key}: ${frames.length} frames`);
  }
}
writeFileSync(join(out, 'manifest.js'), `window.DEMO_MANIFEST = ${JSON.stringify(manifest, null, 1)};\n`);
console.log('wrote docs/demo/manifest.js');
