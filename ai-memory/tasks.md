# Task index

State is reconciled against actual repository and GitHub Actions evidence, not
against the presence of files. "complete" requires committed evidence; CI claims
require an observed green Actions run.

| ID | State | Summary | Evidence/continuation |
|---|---|---|---|
| BOOT-001 | complete | Verify empty destination and initialize it without touching legacy | Commit `a9c3de3a58c96af300e82e88f43347abfcab3643` read back through GitHub |
| REC-001 | complete | Recover legacy requirements, branches, audit, and DB design | `docs/product/REQUIREMENTS.md`; sources reconciled with legacy `project-management/` in APP-REQ-001 |
| APP-001 | complete | Build clean web/API/contracts/infrastructure foundation | Commits `d552a66`..`c637582`; API, web, contracts, migrations and integration spec exist on `main` |
| MEM-002 | complete | Add schemas, validation, evidence, recorder CLI and briefing | `scripts/memory/*.mjs`, `ai-memory/schemas/event.schema.json`; unit tests in `memory.test.mjs` |
| VER-001 | in progress | Observe CI; record checks and commit SHA without overstating results | Runs #1-#7 and #9 failed; run #8 (`c637582`) passed. CI-FIX-001 targets the memory job's test selector; await a new green run on HEAD |
| CI-FIX-001 | in progress | Fix the memory job so it runs the actual test files | `.github/workflows/ci.yml` now runs `node --test scripts/memory/*.test.mjs` (commit `dc6585b`). Confirm the next Actions run is green before marking complete |
| APP-REQ-001 | complete | Reconcile requirement classifications and sources with legacy evidence | `docs/product/REQUIREMENTS.md` stack-approval note; legacy `DECISIONS.md` D2-D7 and `PROJECT_CONTEXT.md` §8 cited |
| HOT-001 | pending | Independent two-agent handoff drill using GitHub alone | See `ai-memory/HANDOFF-TEST.md`; Agent A has seeded the task, Agent B must recover it in a separate conversation |

## Exact next action

1. Read the latest Actions run on `main` for commit at HEAD. If the `memory` job
   is green, mark CI-FIX-001 and VER-001 complete with the run URL as evidence.
2. If any job is still red, read its job summary (each command prints PASS/FAIL
   plus the last 45 log lines into the run summary) and fix the specific command.
3. Then execute HOT-001 as the next real task.
