# Inkspection-ABM

An agent-based simulation of multimodal document fraud detection, delivered as a web app.

**Course:** Agent-Based Modeling · **Team:** Abdul Wasay (FA23-BAI-043), Muhammad Taha (FA23-BAI-055)
**Source project:** Inkspection (Computer Vision semester project, COMSATS Wah)

Each Inkspection agent (Orchestrator, Vision Forensic, OCR & Layout, Semantic Logic, Adjudicator)
is a software agent in the simulation, and a receipt is a grid of word agents. The model asks:

> Under what conditions does cross-modal corroboration (pixel + typography + semantics on the same
> word) detect forgery better than any single-modality detector?

## Run it

Requires Node.js 20 or newer. There are no packages to install.

```bash
node scripts/import-findit.mjs  # only if data/receipts.json is missing: data/findit2/ → receipts.json
npm start            # open http://localhost:8080
npm test             # unit and verification tests
npm run experiments  # headless E1–E6 → results/*.csv
```

## Repository map

| Path | What it is |
|---|---|
| `docs/ARCHITECTURE.md` | The model design (written by the team) |
| `docs/SPEC.md` | Implementation contract the build agents coded against |
| `docs/RESULTS.md` | Experiment results and the answer to the research question |
| `src/sim/` | Simulation core: agents, fusion, baselines, metrics (runs in browser and Node) |
| `src/ui/` | Browser interface: receipt canvas, controls, plots, audit report |
| `tests/` | `node:test` verification tests |
| `data/` | Real receipt templates (`receipts.json`) from the Find it again! dataset; how they were built and the licence status in `data/README.md` |
| `scripts/` | Static server, dataset import, headless experiment runner, plotting |
| `results/` | Experiment CSVs and figures |
| `pipeline/` | How the project was built by an agentic AI pipeline: role prompts and each agent's log |

## How it was built

See [`pipeline/README.md`](pipeline/README.md). In short: an Orchestrator agent turned the design
into a contract, a Core Coder and a UI Coder built the two halves in parallel, a Reviewer checked
spec conformance and integration, and a Tester ran the verification checks and experiments.
