# Current status

Last verified: 2026-12-06T02:50:00Z
Last verified application code HEAD: 0f77c3d2aa9177fba43e0fd4f4588525ca9465f3 (run 53: app and web pass, memory fail on the stale HEAD record that this commit fixes)
Last CI-verified commit: 2221f39d0f393e03eee255107fdd5fd44e5be1a6 (run #52, id 47595846431, app, web and memory pass, agent-read from the run page)
Branch: main

The commit that writes this file changes only `ai-memory/`, `scripts/memory/`,
`.github/workflows/ci.yml` and root `package.json` scripts. If `git log -1`
shows a later commit touching `apps/` or `packages/`, the application HEAD above
is stale: re-verify before trusting this file. `npm run memory:state` and
`npm run memory:brief` check this automatically and fail or warn.

## Read this first

1. `AGENTS.md` (start-here checklist and status labels).
2. This file.
3. `ai-memory/tasks.md` (what to do next, with exact next actions).
4. `ai-memory/decisions.md` (why things are the way they are).
5. `docs/product/REQUIREMENTS.md` (what the product must do).
6. Event history: `ai-memory/events/*.jsonl`, append-only. Files are read in
   name order; several share a date, so read all of them.

Run `npm run memory:brief` for a generated briefing with stale-state warnings.

## Repository state

GitHub authentication verified as `mazarqabr-cloud`. Write access confirmed by
this and previous commits. One branch (`main`), no open pull requests.

The main branch holds:
- Monorepo with workspaces `packages/contracts`, `apps/api`, `apps/web`.
- NestJS API with auth, location, matching, calls, reporting, evidence,
  moderation, admin and AI gateway modules; a public `GET /api/v1/config`
  endpoint carrying server-authoritative client settings (REC-002); database
  migrations; integration spec.
- Next.js web app with i18n (English and Persian, manual selection, RTL for
  Persian; decision I18N-003), encrypted recording engine with an in-page
  translated passphrase form and a server-configured rolling archive limit,
  call engine and PWA.
- Agent memory system: scripts, schema, validator, CLI, briefing generator,
  separation check, state-consistency check with structural guards, and unit tests.
- Product records in `docs/product/`, now ending with a
  requirement-to-implementation-to-test trace (HOT-001-TASK, `0670c58`).

MEMORY-RELIABILITY-001 is closed. Its last commit before this closure,
`e0e71ef`, passed run 40 on all three jobs.

## CI status

GitHub Actions, `ci.yml`. Three jobs: `app`, `web`, `memory`.

Every commit-to-run association below was read from that run's own page
(`/actions/runs/<id>`) or the commit's checks page (`/commit/<sha>/checks`),
both of which name the commit, except run 40, which the user confirmed
independently (event `evt-20261205-ci-run40-correction`). None is inferred
from run-list order. See events `evt-20261205-ci-exact-001`,
`evt-20261205-ci-exact-closure-001`, `evt-20261205-ci-exact-closure-002`,
`evt-20261205-mem-005-ci-verified`, `evt-20261205-ci-run40-verified`,
`evt-20261205-ci-run40-correction`, `evt-20261206-hot001-task-completed`,
`evt-20261206-i18n-002-completed`, `evt-20261206-i18n-002-ci-verified` and
`evt-20261206-rec-002-completed`.
For runs 41 onward a job counts as passed when the run is Success, or when the
run failed and that job has no error annotation on the run page.

| Commit | Run | Result |
|---|---|---|
| `c637582` (APP-001) | 8 | pass (first green run) |
| `5eb126c` | 14 | pass, all three jobs |
| `e019b1f` (CI-FIX-001) | 15 | pass, all three jobs |
| `24313c9` (MEM-003) | 23 | pass, all three jobs |
| `0e58759` (SEC-WEB-001) | 24 | pass, all three jobs |
| `d1e6d3f` (EVD-001) | 26 | pass, all three jobs |
| `6677efc` (EVD-HOLD-001) | 27 | pass, all three jobs |
| `ded8a00` | 28 | pass |
| `4a5bbbd` (EVD-005) | 29 | pass, all three jobs |
| `56f0a05` | 30 | FAIL in the memory job, expected |
| `375de28` | 31 | pass, all three jobs |
| `2543fff` | 32 | pass (memory job) |
| `42bc297` (MEM-004) | 33 | pass, all three jobs |
| `5b7464d` | 34 | FAIL in the memory job, expected (new state check caught a mid-sync record) |
| `540919a` | 35 | FAIL in the memory job, expected (same) |
| `d5dc564` | 36 | pass, all three jobs |
| `0a98c06` | 37 | pass, all three jobs |
| `12c986d` | 38 | pass |
| `012afea` (MEM-005) | 39 | pass, all three jobs |
| `e0e71ef` | 40 (id 47581525453) | pass, all three jobs (user-confirmed) |
| `66acb8e` | 41 (id 47581846564) | pass, all three jobs |
| `edc9011` | 42 (id 47581981997) | pass, all three jobs |
| `701d6af` (HOT-001 Agent B recovery event) | 43 (id 47586910633) | pass, all three jobs |
| `0670c58` (HOT-001-TASK) | 44 (id 47587048463) | pass, all three jobs |
| `623dfa8` (HOT-001-TASK records) | 45 (id 47587305671) | pass, all three jobs |
| `dbb57c0` (I18N-002 task.started) | 46 (id 47593419680) | pass, all three jobs |
| `a52d85a` (I18N-002 implementation) | 47 (id 47594074362) | FAIL in web and memory; app pass |
| `ce3e40d` (I18N-002 test selector fix) | 48 (id 47594207674) | FAIL in web and memory; app pass |
| `2220b95` (I18N-002 progress event) | 49 (id 47594401911) | FAIL in web and memory; app pass |
| `c8c0d10` (I18N-002 vitest alias) | 50 (id 47594462953) | FAIL in memory only; app and web pass |
| `650da85` (I18N-002 records) | 51 (id 47594812683) | pass, all three jobs |
| `2221f39` (I18N-002 CI correction) | 52 (id 47595846431) | pass, all three jobs |
| `0f77c3d` (REC-002 implementation) | 53 (id 47599507076) | FAIL in memory only (expected stale HEAD record); app pass 1m 12s, web pass 59s |

History before that: runs 1 to 7 failed; run 8 passed; runs 9 to 13 failed in
the memory job because in `scripts/memory/lib.mjs` the generic `key: value`
redaction rule ran before the bearer rule and left the token in
`Authorization: Bearer <token>`; fixed in `5eb126c` and `e019b1f`.

The expected failures are not regressions. Run 30: `56f0a05` wrote an event
with type `handoff.checkpoint`, which is not in the enum in
`ai-memory/schemas/event.schema.json`; `375de28` corrected it. Runs 34 and 35:
the state check added by MEM-004 found records that were still mid-sync in
those commits; the records were fixed, not the check, and run 36 is green.
Run numbers 34 to 36 follow from the run pages listed in
`evt-20261205-mission-ci-final-001`.

Runs 47 to 49 web failures are real failures of agent-written tests, not
expected ones. The cause supported by the green web job in run 50 is a
missing `@/` path alias in `apps/web/vitest.config.ts`; the step log was not
read, so this is inferred from which change turned the job green.

Runs 47 to 50 and run 53 memory failures: the MEM-004 stale application HEAD
check. Those commits changed `apps/` or `packages/` (or followed such a commit)
while this file still named an older application HEAD; the next records commit
updated the line and the job passed. For runs 47 to 50 the cause is inferred
from that pattern, not read from the log; for run 53 it was predicted in
`evt-20261206-rec-002-started` before the run existed, and app and web were
green on the same run. Earlier records said the runs 47 to 50 memory jobs were
"not observed"; corrected in `evt-20261206-i18n-002-ci-verified`.

The commit that writes this file is unverified when written.

## Tasks

See `ai-memory/tasks.md` for the full table with next actions. These three
lists must agree with that table; `npm run memory:state` fails if they do not,
or if a task in the table is missing from all three.

- Complete: BOOT-001, REC-001, APP-001, MEM-002, VER-001, CI-FIX-001, APP-REQ-001, MEM-003, AUDIT-001, SEC-WEB-001, EVD-001, EVD-HOLD-001, EVD-005, MEM-004, MEM-005, HOT-001-TASK, I18N-002, REC-002.
- Pending: EVD-003, EVD-004, REC-001-GAP, RL-001, ADM-AI-001, TEST-001, HOT-001, CI-MAINT-001.
- Blocked on user decisions: EVD-002, RT-001, PRIV-001.

## Stale record corrections

Append corrections here; do not delete earlier ones.

- `current-status.md` previously said the next task was to implement the
  monorepo foundation. That work is done.
- `tasks.md` previously showed APP-001 and MEM-002 as "in progress" and VER-001
  as "pending". Corrected.
- `docs/product/REQUIREMENTS.md` listed the full stack as CONFIRMED without
  noting that D2-D7 were "Proposed (pending approval)" in the legacy source. A
  correction section was prepended; the confirmed body is unchanged.
- The event log had no entries covering application commits (ae8188d to
  c637582), CI runs, or task completions. Backfill events appended.
- `task_id: "bootstrap"` in the original event did not match `BOOT-001`; a
  backfill completion event closes the gap.
- This file previously named code HEAD `0e58759`, then `6677efc`, and listed
  EVD-002 as blocked only on EVD-001. EVD-001 is done; EVD-002 waits on D-D.
- `docs/product/REQUIREMENTS.md` "Implementation status" still says only run
  8 has passed. That paragraph is stale; this file is authoritative for CI.
- 2026-12-05: this file previously said the application HEAD `4a5bbbd` was
  "CI NOT yet verified" and named `ded8a00` as the last CI-verified commit.
  Both statements are now obsolete: `4a5bbbd` passed in run 29 and the newer
  memory commits passed in runs 31 and 32, each confirmed on its own commit
  checks page.
- 2026-12-05: `tasks.md` previously marked EVD-005 "complete (CI pending)".
  Its CI run is verified green, so the row now reads `complete`.
- 2026-12-05: BOOT-001, APP-REQ-001, MEM-003 and AUDIT-001 were marked complete
  in `tasks.md` with no `task.completed` event. Backfill events appended in
  `ai-memory/events/2026-12-05-memory-reliability.jsonl`. `npm run memory:state`
  now fails if this gap reappears.
- 2026-12-05: MEM-004 was completed and marked complete in `tasks.md` while
  this file still listed it as pending. The new state check caught the
  contradiction; this file was corrected rather than the check relaxed.
- 2026-12-05: this file said the runs covering `5eb126c` through `ded8a00`
  were order-inferred, and the final mission event confirmed only the `app`
  job on `0a98c06`. Both gaps are closed: every one of those commits now has
  an exact run number in the table above, and run 37 on `0a98c06` passed all
  three jobs.
- 2026-12-05: MEM-005 was recorded as awaiting CI confirmation. Run 39 on
  `012afea` passed all three jobs; the row in `tasks.md` is updated.
- 2026-12-05: this file named `012afea` (run 39) as the last CI-verified commit
  and left `e0e71ef` unverified. The user confirmed run 40 on `e0e71ef` passed
  all three jobs; recorded in `evt-20261205-ci-run40-verified`.
- 2026-12-05: `evt-20261205-ci-run40-verified` says the run 40 result was
  read from the run page by an agent. It was user-confirmed. Corrected by the
  appended event `evt-20261205-ci-run40-correction`; the original is unchanged.
- 2026-12-06: this file and `tasks.md` said HOT-001 had not been run and that
  the trace in `REQUIREMENTS.md` was pending. Agent B ran in a conversation
  without predecessor chat access and completed HOT-001-TASK in `0670c58`.
  HOT-001 stays pending until the user records the verdict.
- 2026-12-06: the application HEAD moved from `4a5bbbd` to `c8c0d10`
  (I18N-002). The I18N-002 row in `tasks.md` said "en/fa/ky"; the user
  narrowed the scope to en and fa (decision I18N-003). The progress event
  `evt-20261206-i18n-002-progress` blamed the first web failure on a test
  selector; that was not the whole cause, corrected in
  `evt-20261206-i18n-002-completed`.
- 2026-12-06: this file, written in `650da85`, said the app and memory jobs
  were not observed on any I18N-002 commit and that only one job was visible
  per commit. The run pages for runs 41 to 51 show every job. The memory job
  failed on `a52d85a`, `ce3e40d`, `2220b95` and `c8c0d10`; the app job passed
  on all of them; run 51 on `650da85` passed all three. `701d6af` and
  `0670c58` were listed as partial; both passed all three jobs (runs 43, 44).
  The completion event's "eight new keys" is wrong; there are nine. Corrected
  in `evt-20261206-i18n-002-ci-verified`.
- 2026-12-06: run 52 on `2221f39` was left unconfirmed by the session that
  wrote it. It is Success with app, web and memory all green (run page
  47595846431), read in the REC-002 session.
- 2026-12-06: the application HEAD moved from `c8c0d10` to `0f77c3d`
  (REC-002). The REC-002 row in `tasks.md` moves from pending to complete.
  The memory job failed on `0f77c3d` for the stale HEAD line that this commit
  updates; that failure was predicted in `evt-20261206-rec-002-started`.

## Verification limits

- Job logs require sign-in and were not read. Job-level pass/fail comes from
  run pages and commit checks pages, which name the commit; step-level output
  was not read. Run 40 is user-confirmed, not agent-read.
- On failed runs 47 to 50 and 53, a job is counted as passed because the run
  page shows no error annotation for it and it ran to a normal duration, not
  from a per-job status badge.
- Commit checks pages read without sign-in show only one job per commit; run
  pages (`/actions/runs/<id>`) show all three. Use run pages.
- AUDIT-001 is static code reading. No browser, device, LiveKit, real database
  server, real S3 bucket or deployment test has been recorded in any session.
  The I18N-002 passphrase form and Persian RTL layout were checked only in
  jsdom unit tests, never in a real browser.
- REC-002: the new `GET /api/v1/config` route was never called against a
  running API. Its evidence is a controller unit test and a mocked-fetch client
  test, both in CI, plus a typecheck and build. There is no integration-spec
  coverage for the route and no component test for the call page's fetch or
  pruning path.
- No agent has run the test suites locally. All test evidence comes from
  GitHub Actions. The MEM-004 and MEM-005 unit tests were written in sessions
  with no Node runtime; their only execution is the CI memory job.
- The fa and ky strings added for EVD-005 and the fa strings added for
  I18N-002 are agent translations and have not been reviewed by a native
  speaker.
- HOT-001: Agent B has run; the verdict is not recorded. Agent B was the
  chat that wrote the events in `2026-12-06-hot-001-agent-b.jsonl`; it had no
  access to earlier agents' conversations but this cannot be proven from the
  repository alone, so the user must judge it.
- GitHub code search returned no results for every query in the HOT-001
  Agent B session, including terms known to exist. Absence findings in the
  `REQUIREMENTS.md` trace rest on directory listings and opened files.
- `unevidencedCiRefs` confirms a cited SHA appears in some event; it does not
  confirm the cited run number is correct. Run numbers are checked by hand.
- All three CI jobs emit a Node.js 20 deprecation warning for
  `actions/checkout@v4` and `actions/setup-node@v4` (CI-MAINT-001). Warning
  only; not a failure.
- The commit that writes this file cannot record its own CI result. Confirm it
  on its run page before trusting the "Last CI-verified commit" line as current.

## Open user decisions

- D-D: evidence encryption and moderator-access protocol, evidence media
  format and maximum upload size. Blocks EVD-002 (automatic evidence upload),
  which is a CONFIRMED requirement currently NOT met.
- PRIV-001: legal jurisdiction, minimum user age and privacy terms for
  automatic call recording (NOT RECOVERED).
- RT-001: polling vs `/ws/v1` WebSocket for the lobby.
- OPEN-001: production domains and data-retention periods.
- LiveKit self-hosted vs Cloud; hosting providers; punishment ladder; key
  management; browser test-matrix gate; Hebrew `he`/`iw` code.
- New from the HOT-001-TASK trace (observations, not tasks): should missing
  archive backup/restore, the admin AI assistant and user appeal submission
  become tasks now?
- New from I18N-002: delete `apps/web/src/i18n/messages/ky.json` or keep it
  unregistered; ask for the recording passphrase once per call (current) or
  once per page load (previous behaviour); restore the server-side
  `preferredLanguage` on sign-in on a new device or not.
- New from REC-002: when `GET /api/v1/config` cannot be reached the client
  prunes nothing, so the local archive can exceed the server limit while
  offline. Confirm that this is preferred to caching the last known limit.

## Next task

The authoritative list is the "Exact next action" section of
`ai-memory/tasks.md`. In short: the user records the HOT-001 verdict; confirm
the commit that wrote this file on its run page; then the unblocked lead track
(ADM-AI-001 verification, TEST-001, CI-MAINT-001); and the user decides D-D,
PRIV-001, RT-001, OPEN-001, the three I18N-002 questions and the REC-002
offline-pruning question.
Standing rule for every session: confirm the CI run of the latest commit on its
own run page before trusting this file.
