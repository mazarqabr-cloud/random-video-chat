# Task index

State is reconciled against actual repository and GitHub Actions evidence, not
against the presence of files. "complete" requires committed evidence; CI claims
require an observed green Actions run.

Status labels for requirements follow AGENTS.md (CONFIRMED, IMPLEMENTED,
PROPOSED, UNDECIDED, NOT RECOVERED). Severity in the audit rows below is agent
judgement (PROPOSED), not a user decision.

| ID | State | Summary | Evidence/continuation |
|---|---|---|---|
| BOOT-001 | complete | Verify empty destination and initialize it without touching legacy | Commit `a9c3de3a58c96af300e82e88f43347abfcab3643` read back through GitHub |
| REC-001 | complete | Recover legacy requirements, branches, audit, and DB design | `docs/product/REQUIREMENTS.md`; sources reconciled with legacy `project-management/` in APP-REQ-001 |
| APP-001 | complete | Build clean web/API/contracts/infrastructure foundation | Commits `d552a66`..`c637582`; CI runs #8, #14 and #15 passed |
| MEM-002 | complete | Add schemas, validation, evidence, recorder CLI and briefing | `scripts/memory/*.mjs`; memory unit tests passed in CI runs #14 and #15 |
| VER-001 | complete | Observe CI and record checks without overstating results | Runs #1-#7 and #9-#13 failed; #8 and 15 runs `5eb126c`..`ded8a00` passed (mapping inferred from order). Events `evt-20261206-ver-001`, `-ci-verify-002`, `-003`, `-004` |
| CI-FIX-001 | complete | Fix memory unit-test failure and make test selector explicit | Bearer-token redaction ordering fixed in `e019b1f`; CI run #15 passed. Directory selector hypothesis was false; correction event appended |
| APP-REQ-001 | complete | Reconcile requirement classifications and sources with legacy evidence | `docs/product/REQUIREMENTS.md` stack-approval correction and implementation-status sections; legacy `DECISIONS.md`, `TASKS.md`, and `PROJECT_CONTEXT.md` cited |
| MEM-003 | complete | Separation check fails on missing `apps/`/`packages/` or zero files scanned; scans Docker/deploy config | Commit `24313c9`; CI passed (inferred). No dedicated unit test yet, see MEM-004 |
| AUDIT-001 | complete | Static code audit of apps/api, apps/web, packages/contracts against confirmed requirements | Event `evt-20261206-audit-001`; findings are rows below. Not runtime-verified |
| SEC-WEB-001 | complete | Recording passphrase was stored in `sessionStorage` | Fixed in `0e58759` (`apps/web/src/app/call/[id]/page.tsx`); CI passed (inferred). Regression test still missing (TEST-001) |
| EVD-001 | complete | Evidence upload URL used a hand-made signature, not AWS SigV4 | Fixed in `d1e6d3f`: `apps/api/src/modules/evidence/s3-presign.ts` (node:crypto, no new dependency), `evidence.service.ts`, S3 env validation. Tests: `s3-presign.spec.ts` (AWS docs vector), `evidence.service.spec.ts`, `env.validation.spec.ts`. CI passed (inferred). Not tested against a real bucket |
| EVD-HOLD-001 | complete | Reported conversation's local recording could be deleted by the rolling archive | Fixed in `6677efc`: `apps/web/src/lib/recording/evidence-hold.ts` + test, `apps/web/src/app/reports/page.tsx`. CI passed (inferred) |
| EVD-005 | complete (CI pending) | Failure to set the evidence hold was silently ignored | Fixed in `4a5bbbd`: `tryHoldAsEvidence()` returns held / not-found / failed; report page shows a translated `role=alert` warning; keys `report.evidenceHold.*` in en, fa, ky; 2 new unit tests. VERIFY the CI run for `4a5bbbd` |
| EVD-002 | blocked | Report flow calls `completeEvidence` without uploading the recording (placeholder) | Blocked on user decision D-D (evidence encryption and moderator access; media format and max size are NOT RECOVERED). Event `evt-20261206-evd-002-blocked`. After the decision: PUT the blob to the presigned URL before `completeEvidence`, web unit test with mocked fetch |
| EVD-003 | pending | Presigned PUT cannot enforce maximum upload size | Max size is NOT RECOVERED. Next action after D-D: presigned POST with `content-length-range`, or check object size in `completeEvidence` (HEAD request). Files: `apps/api/src/modules/evidence/` |
| EVD-004 | pending | Local evidence hold is never released after the report is resolved | Next action: define release trigger (report resolved and evidence uploaded, or retention expired); needs EVD-002 and OPEN-001 retention periods. Files: `evidence-hold.ts`, reports page |
| REC-001-GAP | pending | Confirmed OPFS storage, backup/restore and quota recovery not implemented (IndexedDB only) | Next action: confirm exact wording in `docs/product/REQUIREMENTS.md`, then scope smallest change. Files: `apps/web` recording engine |
| REC-002 | pending | Call page hard-codes archive limit 10; server limit is configurable | Next action: read limit from server/config instead of constant. Files: `apps/web/src/app/call/[id]/page.tsx` |
| I18N-002 | pending | Passphrase prompt is an untranslated `window.prompt` | Next action: add message keys for en/fa/ky and use them; replace `window.prompt` with an in-page form. Files: call page, `apps/web/src/i18n/messages/*.json` |
| RT-001 | blocked | Lobby polls every 2 s; confirmed design names `/ws/v1` WebSocket | Blocked on user decision: accept polling for launch or implement WebSocket now. Do not decide for the user |
| RL-001 | pending | Rate limiter is per-process only | Acceptable for a single API instance. Next action before scaling out: move to Redis-backed limiter |
| ADM-AI-001 | pending | Confirmed admin AI assistant not found; no AI provider registered | Next action: search `apps/api` and `apps/web` admin code to verify presence; record result as IMPLEMENTED or missing. No code change before verification |
| TEST-001 | pending | No tests for call/lobby pages or LiveKit grant; no browser/device/deploy tests | Evidence-service tests added in EVD-001; evidence-hold tests in EVD-HOLD-001 and EVD-005. Next action: passphrase-storage regression test for SEC-WEB-001, LiveKit grant unit test |
| PRIV-001 | blocked | Automatic call recording while jurisdiction, minimum age and privacy terms are NOT RECOVERED | Blocked on user decision. Record only; do not change behaviour without the user |
| MEM-004 | pending | No unit test for new separation-check failure modes; no automated stale-status check in `brief.mjs` | Next action: add tests to `scripts/memory/memory.test.mjs`; make `brief.mjs` warn when `current-status.md` HEAD differs from `git rev-parse HEAD` |
| HOT-001 | pending | Independent two-agent handoff drill using GitHub alone | Agent A seeded HOT-001-TASK. Agent B must run in a separate conversation; exact prompt in `ai-memory/HANDOFF-TEST.md`. PREPARED, NOT PASSED |

## Exact next action

1. Verify the CI runs for `4a5bbbd` and for the memory commit that updated this
   file, at https://github.com/mazarqabr-cloud/random-video-chat/actions/workflows/ci.yml
   If the web job failed, check `apps/web/src/i18n/i18n.test.ts` first: it may
   assert matching key sets across locale files.
2. Run HOT-001 Agent B in a genuinely separate conversation using only the
   prompt in `ai-memory/HANDOFF-TEST.md`. Do not call a same-session
   simulation an independent handoff test.
3. Lead track (any agent, independent of HOT-001), smallest unblocked first:
   I18N-002, REC-002, MEM-004, ADM-AI-001 verification, TEST-001. Each needs a
   test and a green CI run checked before claiming it.
4. Ask the user to decide D-D, PRIV-001, RT-001 and OPEN-001.
