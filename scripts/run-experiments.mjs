// Headless experiment runner: node scripts/run-experiments.mjs [E1 E2 ...] [--reps 10] [--docs 200]
// Writes results/<E>.csv and results/summary.json.
import './load-receipts.mjs'; // receipt templates for the simulation core
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { EXPERIMENTS, runExperiment, rowsToCsv } from '../src/sim/experiments.js';
import { createModel } from '../src/sim/model.js';
import { DEFAULT_PARAMS } from '../src/sim/params.js';

function parseArgs(argv) {
  const opts = { keys: [], reps: 10, docs: 200 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--reps') opts.reps = Number(argv[++i]);
    else if (a === '--docs') opts.docs = Number(argv[++i]);
    else if (EXPERIMENTS[a.toUpperCase()]) opts.keys.push(a.toUpperCase());
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (opts.keys.length === 0) opts.keys = Object.keys(EXPERIMENTS);
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
const outDir = fileURLToPath(new URL('../results/', import.meta.url));
await mkdir(outDir, { recursive: true });

const summary = {
  generated: new Date().toISOString(),
  reps: opts.reps,
  docs: opts.docs,
  baseParams: DEFAULT_PARAMS,
  // One default benchmark run, for reference next to the sweeps.
  defaultRun: createModel({ nDocuments: opts.docs }).runBenchmark(opts.docs),
  experiments: {},
};

for (const key of opts.keys) {
  const t0 = performance.now();
  let last = -1;
  const rows = await runExperiment(key, {
    reps: opts.reps,
    nDocuments: opts.docs,
    onProgress: ({ done, total }) => {
      const pct = Math.floor((100 * done) / total);
      if (pct >= last + 10) { last = pct; process.stdout.write(`\r${key} ${pct}%`); }
    },
  });
  await writeFile(join(outDir, `${key}.csv`), rowsToCsv(rows));
  const exp = EXPERIMENTS[key];
  summary.experiments[key] = { name: exp.name, param: exp.param, values: exp.values, rows };
  console.log(`\r${key} (${exp.name}) done in ${((performance.now() - t0) / 1000).toFixed(1)} s → results/${key}.csv`);
}

await writeFile(join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
console.log('Wrote results/summary.json');
