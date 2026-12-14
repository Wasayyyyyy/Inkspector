// Node side of the receipt data: reads data/receipts.json and hands it to the simulation core.
// Importing this module loads the data (tests and scripts just `import './load-receipts.mjs'`).
// The browser does the same with fetch() in src/ui/main.js.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setReceiptData } from '../src/sim/document.js';

export const RECEIPTS_PATH = fileURLToPath(new URL('../data/receipts.json', import.meta.url));

export function loadReceipts(path = RECEIPTS_PATH) {
  if (!existsSync(path)) {
    throw new Error(`${path} not found. Build it with: node scripts/import-findit.mjs (see data/README.md)`);
  }
  return setReceiptData(JSON.parse(readFileSync(path, 'utf8')));
}

export const receiptInfo = loadReceipts();
