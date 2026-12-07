# The agentic build pipeline

Inkspection-ABM was built by a pipeline of AI agents (Claude, via Claude Code), with each
agent playing one fixed role. The design is the same as the system being simulated: a
coordinator, specialists working in parallel against a shared contract, and a final
adjudication stage.

```
 ARCHITECTURE.md (human design)
        │
        ▼
 ┌──────────────────────┐
 │ 1. Orchestrator      │  writes docs/SPEC.md (module contract), scaffolding, role prompts
 └─────────┬────────────┘
           ├───────────────────────────────┐
           ▼                               ▼
 ┌──────────────────────┐        ┌──────────────────────┐
 │ 2a. Core Coder       │        │ 2b. UI Coder         │   run in parallel,
 │ src/sim, tests,      │        │ index.html, css,     │   only coupled through SPEC.md
 │ scripts              │        │ src/ui               │
 └─────────┬────────────┘        └─────────┬────────────┘
           └───────────────┬───────────────┘
                           ├──────────────────────────────┐
                           ▼                              ▼
                ┌──────────────────────┐       ┌──────────────────────┐
                │ 3. Reviewer          │       │ 2c. Design pass      │  run in parallel:
                │ sim: spec + bugs     │       │ UI critique + fixes  │  Reviewer owns src/sim,
                └─────────┬────────────┘       └─────────┬────────────┘  design pass owns src/ui
                          └──────────────┬───────────────┘
                                         ▼
                              ┌──────────────────────┐
                              │ 4. Tester /          │  verification checks (ARCH §13), E1–E6 runs,
                              │    Experimenter      │  docs/RESULTS.md
                              └──────────────────────┘
```

- `prompts/` holds the exact instructions given to each agent.
- `logs/` holds each agent's own report: what it built, the decisions it made, deviations from
  the spec, and open issues. Agents write separate files so the parallel agents never clash.
- The human team owns the design (ARCHITECTURE.md), the review of every stage, and the
  conclusions in the presentation.
