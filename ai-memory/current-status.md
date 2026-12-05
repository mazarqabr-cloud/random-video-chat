# Current status

Last verified: 2026-12-05T22:50:00Z
Last verified application code HEAD: 4a5bbbd974d793b97ea23cb52824491e87fdfa2a (ci run 29, pass)
Last CI-verified commit: 2543fff2d5e350911a4bb1fc8ffa0f78aa8c575e (memory job, pass)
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
6. Event history: `ai-memory/events/*.jsonl`, append-only, newest file last.

Run `npm run memory:brief` for a generated briefing with stale-state warnings.

## Repository state

GitHub authentication verified as `mazarqabr-cloud`. Write access confirmed by
this and previous commits. One branch (`main`), no open pull requests.

The main branch holds:
- Monorepo with workspaces `packages/contracts`, `apps/api`, `apps/web`.
- NestJS API with auth, location, matching, calls, reporting, evidence,
  moderation, admin and AI gateway modules; database migrations; integration spec.
- Next.js web app with i18n, RTL, encrypted recording engine, call engine and PWA.
- Agent memory system: scripts, schema, validator, CLI, briefing generator,
  separation check, state-consistency check and unit tests.
- Product records in `docs/product/`.

## CI status

GitHub Actions, `ci.yml`. Three jobs: `app`, `web`, `memory`.

Commit-to-run associations below were read from each commit's own checks page
(`/commit/<sha>/checks`), not inferred from the order of the run list. Earlier
records that say "inferred from order" are superseded for these commits; see
event `evt-20261205-ci-exact-001`.

| Commit | Run | Result |
|---|---|---|
| `c637582` | 8 | pass (first green run) |
| `4a5bbbd` (EVD-005) | 29 | pass, all three jobs |
| `56f0a05` | 30 | FAIL in the memory job, expected |
| `375de28` | 31 | pass, all three jobs |
| `2543fff` | 32 | pass (memory job confirmed on the commit checks page) |

History before that: runs 1 to 7 failed; run 8 passed; runs 9 to 13 failed in
the memory job because in `scripts/memory/lib.mjs` the generic `key: value`
redaction rule ran before the bearer rule and left the token in
`Authorization: Bearer <token>`; fixed in `5eb126c` and `e019b1f`. The runs
covering `5eb126c` through `ded8a00` are recorded as passing, but their
commit-to-run mapping was inferred from order and has not been re-checked
per commit. Treat those as pass-with-weaker-evidence.

The run 30 failure is not a regression. `56f0a05` wrote an event with type
`handoff.checkpoint`, which is not in the enum in
`ai-memory/schemas/event.schema.json`, so `validate.mjs` correctly rejected it.
`375de28` corrected the type and run 31 is green. See events
`evt-20261206-correction-002` and `evt-20261205-ci-exact-001`.

## Tasks

See `ai-memory/tasks.md` for the full table with next actions. These three
lists must agree with that table; `npm run memory:state` fails if they do not.

- Complete: BOOT-001, REC-001, APP-001, MEM-002, VER-001, CI-FIX-001, APP-REQ-001, MEM-003, AUDIT-001, SEC-WEB-001, EVD-001, EVD-HOLD-001, EVD-005, MEM-004.
- Pending: EVD-003, EVD-004, REC-001-GAP, REC-002, I18N-002, RL-001, ADM-AI-001, TEST-001, HOT-001.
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

## Verification limits

- Job logs require sign-in and were not read. Job-level pass/fail comes from
  the per-commit checks pages, which do name the commit; step-level output was
  not read.
- The runs covering `5eb126c` through `ded8a00` are still order-inferred.
- AUDIT-001 is static code reading. No browser, device, LiveKit, real database
  server, real S3 bucket or deployment test has been recorded in any session.
- No agent has run the test suites locally. All test evidence comes from
  GitHub Actions. The MEM-004 unit tests were written in a session with no
  Node runtime; their only execution is the CI memory job.
- The fa and ky strings added for EVD-005 are agent translations and have not
  been reviewed by a native speaker.
- HOT-001 has not been run. No session so far has been free of predecessor
  context, so none may claim to be the independent Agent B.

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

## Next task

The authoritative list is the "Exact next action" section of
`ai-memory/tasks.md`. In short: confirm the CI run of the latest commit through
its own checks page, then run HOT-001 Agent B in a genuinely separate
conversation, then the unblocked lead track (I18N-002, REC-002, ADM-AI-001
verification, TEST-001), and ask the user to decide D-D, PRIV-001, RT-001 and
OPEN-001.
