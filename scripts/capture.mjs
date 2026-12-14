// Dev tool: drive the running app in headless Chrome over the DevTools protocol and save screenshots.
// No dependencies. Usage: node scripts/capture.mjs <outDir> <WxH> <steps.json> [url]
// steps.json: [{"eval": "js"}, {"wait": ms}, {"waitFor": "js expr"}, {"shot": "name", "full": false}, {"reducedMotion": true}, {"onNewDocument": "js"}]
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [outDir, size, scriptPath, url = 'http://localhost:8080/'] = process.argv.slice(2);
const [W, H] = size.split('x').map(Number);
const steps = JSON.parse(readFileSync(scriptPath, 'utf8'));
mkdirSync(outDir, { recursive: true });
const port = 9300 + Math.floor(Math.random() * 500);
const prof = mkdtempSync(join(tmpdir(), 'cdp-'));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, `--window-size=${W},${H}`, '--hide-scrollbars', 'about:blank'],
  { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
const page = targets.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) console.log('EXC', JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result?.result?.value; };
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
await send('Runtime.enable');
const logs = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION ' + JSON.stringify(m.params.exceptionDetails).slice(0, 300)); if (m.method === 'Runtime.consoleAPICalled' && ['error','warning'].includes(m.params.type)) logs.push(m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ')); });
await send('Page.enable');
await send('Page.navigate', { url });
await sleep(1500);
for (const s of steps) {
  if (s.onNewDocument) await send('Page.addScriptToEvaluateOnNewDocument', { source: s.onNewDocument });
  if (s.reducedMotion) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  if (s.eval) { const v = await ev(s.eval); if (v !== undefined) console.log('eval→', JSON.stringify(v).slice(0, 500)); }
  if (s.wait) await sleep(s.wait);
  if (s.waitFor) { for (let i = 0; i < 600; i++) { if (await ev(s.waitFor)) break; await sleep(250); } }
  if (s.shot) {
    let clip;
    if (s.full) { const h = await ev('document.documentElement.scrollHeight'); await send('Emulation.setDeviceMetricsOverride', { width: W, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(400); }
    const r = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(outDir, `${s.shot}-${W}x${H}.png`), Buffer.from(r.result.data, 'base64'));
    if (s.full) await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    console.log('shot', s.shot);
  }
}
if (logs.length) console.log(logs.join('\n'));
ws.close(); chrome.kill();
process.exit(0);
