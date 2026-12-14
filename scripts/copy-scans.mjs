// Copies the scanned images of the receipt templates (data/receipts.json) from the unzipped
// "Find it again!" dataset into data/findit2/<split>/<id>.png, where the app shows them next
// to the simulated receipt ("Show scan"). data/findit2/ is git-ignored: the dataset states no
// licence, so the scans stay on this machine (see data/README.md).
//
//   node scripts/copy-scans.mjs --from "<path to the unzipped findit2 folder>"
import { readFileSync, copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const i = args.indexOf('--from');
const FROM = i >= 0 ? args[i + 1] : null;
if (!FROM || !existsSync(join(FROM, 'train'))) {
  console.error('Usage: node scripts/copy-scans.mjs --from "<unzipped findit2 folder with train/ val/ test/>"');
  process.exit(1);
}
const data = JSON.parse(readFileSync(join(ROOT, 'data', 'receipts.json'), 'utf8'));
const templates = data.receipts.filter((r) => !r.forged);
let copied = 0;
const missing = [];
for (const r of templates) {
  const src = join(FROM, r.split, `${r.id}.png`);
  if (!existsSync(src)) { missing.push(`${r.split}/${r.id}`); continue; }
  const dir = join(ROOT, 'data', 'findit2', r.split);
  mkdirSync(dir, { recursive: true });
  copyFileSync(src, join(dir, `${r.id}.png`));
  copied++;
}
console.log(`Copied ${copied} of ${templates.length} template scans to data/findit2/<split>/.`);
if (missing.length) console.log(`Missing ${missing.length}:`, missing.slice(0, 10).join(', '));
