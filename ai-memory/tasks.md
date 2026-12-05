# Task index

State is reconciled against actual repository and GitHub Actions evidence, not
against the presence of files. "complete" requires committed evidence; CI claims
require an observed green Actions run.

| ID | State | Summary | Evidence/continuation |
|---|---|---|---|
| BOOT-001 | complete | Verify empty destination and initialize it without touching legacy | Commit `a9c3de3a58c96af300e82e88f43347abfcab3643` read back through GitHub |
| REC-001 | complete | Recover legacy requirements, branches, audit, and DB design | `docs/product/REQUIREMENTS.md`; sources reconciled with legacy `project-management/` in APP-REQ-001 |
| APP-001 | complete | Build clean web/API/contracts/infrastructure foundation | Commits `d552a66`..`c637582`; CI runs #8, #14 and #15 passed |
| MEM-002 | complete | Add schemas, validation, evidence, recorder CLI and briefing | `scripts/memory/*.mjs`; memory unit tests passed in CI runs #14 and #15 |
| VER-001 | complete | Observe CI and record checks without overstating results | Runs #1-#7 and #9-#13 failed; #8, #14 and #15 passed. Event `evt-20261206-ver-001` |
| CI-FIX-001 | complete | Fix memory unit-test failure and make test selector explicit | Bearer-token redaction ordering fixed in `e019b1f`; CI run #15 passed. Directory selector hypothesis was false; correction event appended |
| APP-REQ-001 | complete | Reconcile requirement classifications and sources with legacy evidence | `docs/product/REQUIREMENTS.md` stack-approval correction and implementation-status sections; legacy `DECISIONS.md`, `TASKS.md`, and `PROJECT_CONTEXT.md` cited |
| HOT-001 | pending | Independent two-agent handoff drill using GitHub alone | Agent A seeded HOT-001-TASK. Agent B must run in a separate conversation; exact prompt in `ai-memory/HANDOFF-TEST.md` |

## Exact next action

Run HOT-001 Agent B in a genuinely separate conversation using only the prompt
in `ai-memory/HANDOFF-TEST.md`. Agent B must append `handoff.recovered`, complete
HOT-001-TASK, commit, push, and append the completion event. Do not call the unit
simulation an independent handoff test.
