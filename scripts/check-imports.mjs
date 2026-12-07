// Integration check (stage 3 review): every named import in src/ resolves to an export of its target
// module, and every dynamic import() loads in Node. Usage: node scripts/check-imports.mjs (from the project root)
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = resolve('.');
let bad = 0, n = 0;
for (const dir of ['src/ui', 'src/sim', 'src/sim/agents']) for (const f of readdirSync(dir).filter(f => f.endsWith('.js'))) {
  const file = resolve(dir, f); const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
    const mod = await import(pathToFileURL(resolve(dirname(file), m[2])));
    for (const name of m[1].split(',').map(s => s.trim().split(/\s+as\s+/)[0]).filter(Boolean)) { n++; if (!(name in mod)) { bad++; console.log('MISSING', `${dir}/${f}`, name, 'from', m[2]); } }
  }
  for (const m of src.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)) { n++; try { await import(pathToFileURL(resolve(dirname(file), m[1]))); } catch (e) { bad++; console.log('DYN FAIL', f, m[1], e.message); } }
}
console.log(`${n} imports checked, ${bad} problems`);
