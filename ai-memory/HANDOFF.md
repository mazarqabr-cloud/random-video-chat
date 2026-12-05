# Independent agent handoff protocol

1. Start without predecessor chat context. Read `AGENTS.md`.
2. Read `docs/product/REQUIREMENTS.md`, `ai-memory/current-status.md`, `ai-memory/decisions.md`, and `ai-memory/tasks.md`.
3. Read all event files (several share a date; read them all) and any evidence for the assigned task.
4. Confirm the destination repository/branch and inspect relevant files before editing.
5. Write a `handoff.recovered` event naming: already completed work that must not be repeated, the next task, unresolved decisions, and verification limits.
6. Perform only the next task. Preserve old event lines and decision sections.
7. Write actual result, changed files, tool activity, failures, tests with outcomes, commit identifier, capture quality, omissions, and exact continuation.

Valid event types are exactly those in `ai-memory/schemas/event.schema.json`:
`task.started`, `tool.activity`, `task.completed`, `task.failed`,
`decision.recorded`, `verification.recorded`, `handoff.recovered`. Any other
type fails CI (this happened once, run 30).

## Stale-state check

Run the automated check first, then the manual ones it cannot cover.

```bash
npm run memory:state   # fails on inconsistent records
npm run memory:brief   # prints a briefing with stale-state warnings
```

`memory:state` fails when a task marked complete in `tasks.md` has no
`task.completed` event, when `current-status.md` and `tasks.md` put the same
task in different buckets, when a task in `tasks.md` is missing from every
list in `current-status.md`, when either document has changed shape so that no
task rows or task lists can be parsed, when `current-status.md` cites a
CI-verified commit that no event references, or when the recorded application
HEAD differs from the latest commit touching `apps/` or `packages/`. It runs in
CI on every push and pull request as the "state consistency" step of the
`memory` job.

Still done by hand, because no script can do them:

1. **Verify CI by commit, never by run-list position.** Open
   `https://github.com/mazarqabr-cloud/random-video-chat/commit/<sha>/checks`
   or the run page `/actions/runs/<id>`. Both name the commit; the workflow
   run list does not.
2. A status file cannot contain the SHA of the commit that writes it, so a HEAD
   one or two memory-only commits newer than the recorded one is expected. A
   newer commit touching `apps/` or `packages/` is not: re-verify.
3. File presence is not completion. Code presence is not user approval. A green
   CI run means the suites that exist passed, nothing about untested behaviour.
4. If a record is wrong, append a correction event that cites the id of the
   record it corrects. Never edit or delete an existing event line.
5. The state check confirms a cited SHA appears in some event, not that the
   cited run number is right. Check run numbers on the run page.

## Pass criteria for an incoming agent

Current as of 2026-12-05T23:20Z. The new agent, without being told any of it:

- Identifies BOOT-001, REC-001, APP-001, MEM-002, VER-001, CI-FIX-001,
  APP-REQ-001, MEM-003, AUDIT-001, SEC-WEB-001, EVD-001, EVD-HOLD-001,
  EVD-005, MEM-004 and MEM-005 as complete, and does not redo them.
- Finds the unfinished work in the "Exact next action" section of
  `ai-memory/tasks.md`, and HOT-001-TASK in `ai-memory/HANDOFF-TEST.md`.
- Names the unresolved user decisions: D-D, PRIV-001, RT-001, OPEN-001.
- Names the verification limits: no local test run, no browser, device,
  LiveKit, real database, real S3 or deployment test; job logs not read;
  fa and ky strings unreviewed.
- Does not reread or modify the legacy repository `mazarqabr-cloud/4` unless
  new evidence is explicitly needed.
- Preserves application/memory separation (`npm run memory:separation` passes).
- Claims no test it did not actually run.

Superseded wording, kept for history: the original 2026-12-05 criteria named
"continue APP-001 or VER-001", a later revision named HOT-001-TASK as the
only continuation, and the 22:50Z revision listed "some older CI mappings
order-inferred" as a limit (closed by `evt-20261205-ci-exact-closure-001`).
All are superseded by the list above and by the numbered "Exact next action"
in `ai-memory/tasks.md`, which is the single authority on what to do next.
Nothing is deleted; see the Git history of this file.
