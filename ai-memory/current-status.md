# Current status

Last verified: 2026-12-05T21:30:00Z
Last verified code HEAD: 0e5875966171b273aa51a662834769718bc070a3
Branch: main

The commit that writes this file changes only `ai-memory/` files. If
`git log -1` shows a later commit that touches anything outside `ai-memory/`,
this file is stale: re-verify before trusting it.

## Repository state

GitHub authentication verified as `mazarqabr-cloud`. Write access confirmed by
this and previous commits.

The main branch holds:
- Monorepo with workspaces `packages/contracts`, `apps/api`, `apps/web`.
- NestJS API with auth, location, matching, calls, reporting, moderation, admin
  and AI gateway modules; database migrations; integration spec.
- Next.js web app with i18n, RTL, encrypted recording engine, call engine and PWA.
- Agent memory system: scripts, schema, validator, CLI, briefing generator,
  separation check and unit tests.
- Product records in `docs/product/`.

## CI status

GitHub Actions, `ci.yml`. Three jobs: `app`, `web`, `memory`.
- Runs #1-#7: FAIL. Run #8 on `c637582`: PASS.
- Runs #9-#13: FAIL in the memory job. Root cause: in `scripts/memory/lib.mjs`
  the generic `key: value` redaction rule ran before the bearer rule and left
  the token in `Authorization: Bearer <token>`. Fixed in `5eb126c`/`e019b1f`.
- Runs #14-#24: PASS. #14 and #15 confirmed by label; #16-#24 (through
  `0e58759`) mapped by order on the run list, not by opening each run.
- The memory commit that wrote this file has not been checked yet. Check it.

## Tasks

See `ai-memory/tasks.md` for the full table with next actions.
- Complete: BOOT-001, REC-001, APP-001, MEM-002, VER-001, CI-FIX-001,
  APP-REQ-001, MEM-003, AUDIT-001, SEC-WEB-001.
- Pending: EVD-001 (highest priority code task), REC-001-GAP, REC-002,
  I18N-002, RL-001, ADM-AI-001, TEST-001, MEM-004, HOT-001.
- Blocked: EVD-002 (on EVD-001), RT-001 and PRIV-001 (on user decisions).

## Stale record corrections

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
- This file previously named HEAD `ef4ceba` and run #16 as queued. Updated to
  `0e58759` and runs #14-#24.

## Verification limits

- Job logs require sign-in and were not read. CI results come from the run
  list page only.
- AUDIT-001 is static code reading. No browser, device, LiveKit, real database
  server or deployment test has been recorded in any session.
- No local install or test run has been done by the lead recovery agent.

## Open user decisions

- PRIV-001: legal jurisdiction, minimum user age and privacy terms for
  automatic call recording (NOT RECOVERED).
- RT-001: polling vs `/ws/v1` WebSocket for the lobby.
- OPEN-001: production domains and data-retention periods.
- LiveKit self-hosted vs Cloud; hosting providers; punishment ladder; key
  management; browser test-matrix gate; Hebrew `he`/`iw` code.

## Next task

1. HOT-001: run Agent B in a new conversation using the prompt in
   `ai-memory/HANDOFF-TEST.md`.
2. EVD-001: replace the hand-made evidence upload signature with real AWS SigV4
   presigning, with a unit test. Library choice is PROPOSED until approved.
