# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: plain static HTML/CSS + ES-module JavaScript, no framework, no bundler, no npm
dependencies, served by `scripts/serve.mjs`. Chosen so the simulation core runs unchanged in the
browser and headless in Node (tests, experiments), and so the app runs on any lab machine with Node.

## Users

The two-person student team (Abdul Wasay, Muhammad Taha) who built the model. They run it
themselves to gather results, then present it live in their Agent-Based Modeling course
presentation, driving the app in front of the instructor and classmates.

## Product Purpose

Inkspection-ABM is an agent-based simulation of the Inkspection receipt-forgery detector. Each
detector component is an agent (Orchestrator, Vision Forensic, OCR & Layout, Semantic Logic,
Adjudicator) and a receipt is a grid of word agents. It answers one research question: under what
conditions does cross-modal corroboration (pixel + typography + semantics on the same word) detect
forgery better than any single-modality detector? Success means the team can (a) show the agent
pipeline working live on a receipt and (b) show experiment results that answer the question
honestly.

## Positioning

The mechanism is word-level corroboration: evidence from independent modalities is attached to
the same word and fused, instead of averaging document-level detector scores. Four baselines
(classic ELA, vision-only, rules-only, naive fusion) run on identical documents for comparison.

## Operating Context

- Run locally with `npm start`, opened in a desktop browser.
- Presented live on a classroom projector during the course presentation (resolution unknown;
  1366×768 and 1920×1080 are the assumed targets).
- Experiments are also run headless (`npm run experiments`) for the written results.

## Capabilities and Constraints

- Signals are synthetic abstractions, not real image forensics; the app must never imply otherwise.
- Same seed ⇒ identical results.
- Terminology: phases 1–5, evidence items, modalities (pixel / typography / semantic), tiers
  (Clear / Review / High risk), systems (classic-ela, vision-only, rules-only, naive-fusion,
  inkspection), experiments E1–E6.

## Brand Commitments

Name "Inkspection" (and "Inkspection-ABM") is kept from the team's Computer Vision project. The
visual look is not bound to that project and may differ.

## Evidence on Hand

- `docs/ARCHITECTURE.md` (design), `docs/SPEC.md` (implementation contract).
- Receipt contents and the forgery-type mix come from the Find it again! dataset (ICDAR 2023,
  built on SROIE; `data/README.md`). Only contents and mix are real: the clue signals stay synthetic.
- Experiment results are produced by the model itself (`results/`); no external benchmarks,
  real-image accuracy numbers or user studies exist and none may be claimed.

## Product Principles

1. Show the mechanism: a viewer should see which agent produced which evidence on which word.
2. Every claim traces to evidence: the audit report never mentions a word without evidence ids.
3. Honest comparison: all systems see identical documents and are judged at the same operating point.
4. Demo-first: the live run must be legible to an audience that has never seen the model.
