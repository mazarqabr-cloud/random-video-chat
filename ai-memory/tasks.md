# Task index

State is reconciled against actual repository and GitHub Actions evidence, not
against the presence of files. "complete" requires committed evidence; CI claims
require an observed green Actions run tied to a specific commit through that
run's own page or the commit's checks page, never through run-list position.

Status labels for requirements follow AGENTS.md (CONFIRMED, IMPLEMENTED,
PROPOSED, UNDECIDED, NOT RECOVERED). Severity in the audit rows below is agent
judgement (PROPOSED), not a user decision.

`npm run memory:state` fails if any row marked complete here has no
`task.completed` event, if this table contradicts `current-status.md`, if a
row here is missing from every list in `current-status.md`, or if either
document changes shape so that nothing can be parsed.

| ID | State | Summary | Evidence/continuation |
|---|---|---|---|
| BOOT-001 | complete | Verify empty destination and initialize it without touching legacy | Commit `a9c3de3a58c96af300e82e88f43347abfcab3643` read back through GitHub. Events `evt-20261206-backfill-boot-001`, `evt-20261205-backfill-boot-001-b` |
| REC-001 | complete | Recover legacy requirements, branches, audit, and DB design | `docs/product/REQUIREMENTS.md`; sources reconciled with legacy `project-management/` in APP-REQ-001. Event `evt-20261205-recovery-001` |
| APP-001 | complete | Build clean web/API/contracts/infrastructure foundation | Commits `d552a66`..`c637582`; CI run 8 on `c637582` passed (exact). Means code exists and builds/tests in CI, not runtime or deployment verification |
| MEM-002 | complete | Add schemas, validation, evidence, recorder CLI and briefing | `scripts/memory/*.mjs`; memory unit tests green in the ci memory job, latest exact confirmation run 52 on `2221f39` (agent-read) |
| VER-001 | complete | Observe CI and record checks without overstating results | Runs 1-7 and 9-13 failed; 8 passed. Every later commit mapped to its exact run (table in `current-status.md`), through run 53. Events `evt-20261206-ver-001`, `-ci-verify-002`..`-004`, `evt-20261205-ci-exact-001`, `evt-20261205-ci-exact-closure-001`, `evt-20261205-ci-run40-verified`, `evt-20261205-ci-run40-correction`, `evt-20261206-i18n-002-ci-verified`, `evt-20261206-rec-002-completed` |
| CI-FIX-001 | complete | Fix memory unit-test failure and make test selector explicit | Bearer-token redaction ordering fixed in `5eb126c` (run 14) and `e019b1f` (run 15), both exact. Directory selector hypothesis was false; correction event `evt-20261206-correction-001` appended |
| APP-REQ-001 | complete | Reconcile requirement classifications and sources with legacy evidence | `docs/product/REQUIREMENTS.md` stack-approval correction; `decisions.md` ARC-003. Event `evt-20261205-backfill-app-req-001` |
| MEM-003 | complete | Separation check fails on missing `apps/`/`packages/` or zero files scanned; scans Docker/deploy config | Commit `24313c9`, run 23 (exact). Event `evt-20261205-backfill-mem-003`. Dedicated unit tests delivered under MEM-004 |
| AUDIT-001 | complete | Static code audit of apps/api, apps/web, packages/contracts against confirmed requirements | Event `evt-20261206-audit-001` holds the findings; `evt-20261205-backfill-audit-001` closes it under a completion event. Static reading only, not runtime-verified |
| SEC-WEB-001 | complete | Recording passphrase was stored in `sessionStorage` | Fixed in `0e58759` (`apps/web/src/app/call/[id]/page.tsx`), run 24 passed (exact). Regression test added under I18N-002 in `apps/web/src/components/PassphraseForm.test.tsx`, green in run 50 (web) and run 51 |
| EVD-001 | complete | Evidence upload URL used a hand-made signature, not AWS SigV4 | Fixed in `d1e6d3f`: `apps/api/src/modules/evidence/s3-presign.ts` (node:crypto, no new dependency), `evidence.service.ts`, S3 env validation. Tests: `s3-presign.spec.ts` (AWS docs vector), `evidence.service.spec.ts`, `env.validation.spec.ts`. Run 26 passed (exact). Not tested against a real bucket |
| EVD-HOLD-001 | complete | Reported conversation's local recording could be deleted by the rolling archive | Fixed in `6677efc`: `apps/web/src/lib/recording/evidence-hold.ts` + test, `apps/web/src/app/reports/page.tsx`. Run 27 passed (exact) |
| EVD-005 | complete | Failure to set the evidence hold was silently ignored | Fixed in `4a5bbbd`: `tryHoldAsEvidence()` returns held / not-found / failed; report page shows a translated `role=alert` warning; keys `report.evidenceHold.*` in en, fa, ky; 2 new unit tests. Run 29 passed (exact). fa and ky strings are agent translations, unreviewed |
| MEM-004 | complete | Automated stale-state and handoff validation | `scripts/memory/state.mjs`, `check-state.mjs`, `state.test.mjs`, stale-state warnings in `brief.mjs`, `memory:state` step in `ci.yml`. Detects missing task events, invalid event types, unevidenced CI SHAs, stale application HEAD and contradictory handoff buckets. Runs 33 (`42bc297`), 36 (`d5dc564`) and 37 (`0a98c06`) passed all three jobs (exact). Events `evt-20261205-mem-004-complete`, `evt-20261205-ci-exact-closure-002`. The stale-HEAD check has since caught real record drift in runs 47 to 50 and 53 |
| MEM-005 | complete | State check fails loudly instead of silently losing coverage | `structuralProblems()` and `tasksMissingFromStatus()` in `state.mjs`, wired into `check-state.mjs`; 4 new tests in `state.test.mjs` (13 total). Commit `012afea`, run 39 passed all three jobs (exact). Events `evt-20261205-mem-005-complete`, `evt-20261205-mem-005-ci-verified` |
| HOT-001-TASK | complete | Append a requirement-to-implementation-to-test trace for CONFIRMED requirements to `docs/product/REQUIREMENTS.md` without changing classifications | Done by the HOT-001 Agent B session in `0670c58` (final section of `REQUIREMENTS.md`; nothing above it changed). `handoff.recovered` committed first in `701d6af`. Run 44 on `0670c58` and run 45 on `623dfa8` passed all three jobs (run pages). Events `evt-20261206-hot001-agent-b-recovered`, `evt-20261206-hot001-task-completed`, `evt-20261206-i18n-002-ci-verified`. The trace lists six gaps as observations, not approved tasks |
| I18N-002 | complete | Passphrase prompt was an untranslated `window.prompt` | Scope corrected by the user (decision I18N-003): en and fa only, manual selection, no device detection, English default, full RTL, extensible. In-page `PassphraseForm` (`apps/web/src/components/`) with nine `call.passphrase.*` keys in en and fa; contracts `SELECTABLE_LOCALES`; detection removed from `providers.tsx`; `ky.json` kept unregistered. Commits `a52d85a`, `ce3e40d`, `c8c0d10`, records `650da85`. Runs 47 to 49 failed web and memory; run 50 on `c8c0d10` passed app and web, failed memory (stale HEAD record, inferred); run 51 on `650da85` passed all three jobs (run pages). App job, which runs the contracts locale test, passed on every I18N-002 commit. Events `evt-20261206-i18n-002-started`, `-progress`, `evt-20261206-i18n-003-decision`, `evt-20261206-i18n-002-completed`, `evt-20261206-i18n-002-ci-verified`. fa strings unreviewed agent translations |
| REC-002 | complete | Call page hard-coded archive limit 10; server limit is configurable | Fixed in `0f77c3d`. `ARCHIVE_LIMIT` is gone; no client-side archive-limit constant remains. New contracts type `ClientConfig`, new `@Public() GET /api/v1/config` (`apps/api/src/modules/config/client-config.controller.ts`, registered in `app.module.ts`) serving `AppConfig.recordingArchiveLimit`, new `api.clientConfig()`, and `selectForServerLimit()` in `apps/web/src/lib/recording/archive.ts`. The call page fetches the limit once per call; when the fetch fails the limit stays null and nothing is pruned, so there is no hard-coded fallback. Tests: `client-config.controller.spec.ts` (default, configured, boundaries 1 and 100, rejection of 0/101/'ten'), `apps/web/src/lib/api.test.ts`, four `selectForServerLimit` cases in `archive.test.ts`. Run 53 (id 47599507076) on `0f77c3d`: app and web PASS, memory FAIL on the expected stale HEAD record, corrected by the records commit. Events `evt-20261206-rec-002-started`, `evt-20261206-rec-002-completed` |
| EVD-002 | blocked | Report flow calls `completeEvidence` without uploading the recording (placeholder) | Blocked on user decision D-D (evidence encryption and moderator access; media format and max size are NOT RECOVERED). Event `evt-20261206-evd-002-blocked`. After the decision: PUT the blob to the presigned URL before `completeEvidence`, web unit test with mocked fetch |
| EVD-003 | pending | Presigned PUT cannot enforce maximum upload size | Max size is NOT RECOVERED. Next action after D-D: presigned POST with `content-length-range`, or check object size in `completeEvidence` (HEAD request). Files: `apps/api/src/modules/evidence/` |
| EVD-004 | pending | Local evidence hold is never released after the report is resolved | Next action: define release trigger (report resolved and evidence uploaded, or retention expired); needs EVD-002 and OPEN-001 retention periods. Files: `evidence-hold.ts`, reports page |
| REC-001-GAP | pending | Confirmed OPFS storage, backup/restore and quota recovery not implemented (IndexedDB only) | Next action: confirm exact wording in `docs/product/REQUIREMENTS.md`, then scope smallest change. Files: `apps/web` recording engine. The HOT-001-TASK trace independently found the same OPFS and backup/restore gaps. `selectForQuotaRelief` exists but is still not called from anywhere |
| RT-001 | blocked | Lobby polls every 2 s; confirmed design names `/ws/v1` WebSocket | Blocked on user decision: accept polling for launch or implement WebSocket now. Do not decide for the user |
| RL-001 | pending | Rate limiter is per-process only | Acceptable for a single API instance. Next action before scaling out: move to Redis-backed limiter |
| ADM-AI-001 | pending | Confirmed admin AI assistant not found; no AI provider registered | Next action: search `apps/api` and `apps/web` admin code to verify presence; record result as IMPLEMENTED or missing. No code change before verification. The HOT-001-TASK trace found only `admin.controller`, `admin.module`, `audit.service` and `settings.service` in `apps/api/src/modules/admin/`; `apps/web` admin page not yet checked for it |
| TEST-001 | pending | No tests for call/lobby pages or LiveKit grant; no browser/device/deploy tests | Evidence-service tests added in EVD-001; evidence-hold tests in EVD-HOLD-001 and EVD-005; SEC-WEB-001 passphrase-storage regression test and the first React component test added in I18N-002; the first `apps/web/src/lib/api.ts` test added in REC-002. Next action: LiveKit grant unit test, then call/lobby page tests. The call page's own config-fetch and pruning path is still untested as a component |
| PRIV-001 | blocked | Automatic call recording while jurisdiction, minimum age and privacy terms are NOT RECOVERED | Blocked on user decision. Record only; do not change behaviour without the user |
| HOT-001 | pending | Independent two-agent handoff drill using GitHub alone | Agent B ran on 2026-12-06 in a conversation with no access to earlier agents' chats: `handoff.recovered` in `701d6af`, HOT-001-TASK done in `0670c58`. Agent B does not grade itself. Awaiting the user's `verification.recorded` event, pass or fail, against the criteria in `ai-memory/HANDOFF-TEST.md` |
| CI-MAINT-001 | pending | All three CI jobs warn that `actions/checkout@v4` and `actions/setup-node@v4` target the deprecated Node.js 20 runtime | Warning only, seen on runs 37 to 53. Next action: bump both actions to a release that targets Node.js 24 in `.github/workflows/ci.yml`, then confirm the warning is gone on the run page. CI-only change; do not touch application code |

## Standing rule (every session, before any task)

Open `https://github.com/mazarqabr-cloud/random-video-chat/actions` and then
the run page (`/actions/runs/<id>`) for the latest main commit, and confirm the
`memory`, `app` and `web` jobs succeeded. Run pages show all three jobs without
sign-in; commit checks pages show only one. The last commit recorded as
verified on all three jobs is `2221f39` (run 52, id 47595846431, agent-read).
The newer application commit `0f77c3d` has app and web green and a memory
failure caused by the record this commit fixes.
Anything newer is unverified until you check it.
If the memory job failed, read the step named
"Validate memory, separation, state and handoff": the state check fails when
this table and `current-status.md` disagree, when a row marked complete has
no `task.completed` event, or when either document can no longer be parsed.
Fix the record, do not weaken the check. Then continue with the list below.

Known recurring pattern: a commit that changes `apps/` or `packages/` fails
the memory job because `current-status.md` still names the previous
application HEAD. That is the MEM-004 check working. Record the new HEAD in
the following commit and confirm that commit's own run.

## Exact next action

Do these in order. Each needs a test and a CI run checked through its own run
page or `/commit/<sha>/checks` before it may be called complete. Record a task
complete only after all three jobs are observed; I18N-002 broke this order.

1. HOT-001: the user compares the Agent B events
   (`ai-memory/events/2026-12-06-hot-001-agent-b.jsonl`) against the pass
   criteria in `ai-memory/HANDOFF-TEST.md` and appends a
   `verification.recorded` event, pass or fail. Agent B must not record its
   own verdict.
2. Confirm all three jobs on the commit that records REC-002 (the commit
   after `0f77c3d`). If the memory job still fails, read its step output and
   fix the record before new work.
3. Lead track, unblocked, smallest first: ADM-AI-001 verification (read-only,
   no code change until verified), then TEST-001 (LiveKit grant unit test
   next; the SEC-WEB-001 regression test is done). CI-MAINT-001 can be done at
   any point; it touches CI only.
4. Ask the user to decide D-D (blocks EVD-002, EVD-003, EVD-004), PRIV-001,
   RT-001 and OPEN-001. Do not decide any of them for the user. The trace in
   `REQUIREMENTS.md` also raises whether missing backup/restore, admin AI
   assistant and user appeal submission should become tasks; ask, do not assume.
   From I18N-002: keep or delete `ky.json`; passphrase asked once per call
   (current) or once per page load (previous); restore the server-side
   `preferredLanguage` on sign-in or not.
   From REC-002: when the client cannot reach `GET /api/v1/config` it now
   prunes nothing, so a long offline spell can let the local archive grow past
   the server limit. Confirm that this is preferred to any client-side cache of
   the last known limit.
