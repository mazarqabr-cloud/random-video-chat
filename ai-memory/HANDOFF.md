# Independent agent handoff protocol

1. Start without predecessor chat context. Read `AGENTS.md`.
2. Read `docs/product/REQUIREMENTS.md`, `ai-memory/current-status.md`, `ai-memory/decisions.md`, and `ai-memory/tasks.md`.
3. Read the newest event files and any evidence for the assigned task.
4. Confirm the destination repository/branch and inspect relevant files before editing.
5. Write a `handoff.recovered` event naming: already completed work that must not be repeated, the next task, unresolved decisions, and verification limits.
6. Perform only the next task. Preserve old event lines and decision sections.
7. Write actual result, changed files, tool activity, failures, tests with outcomes, commit identifier, capture quality, omissions, and exact continuation.

## Stale-state check (added 2026-12-06)

Before trusting `current-status.md` or `tasks.md`, compare them with reality:

1. Read the latest commit on `main`. If `current-status.md` names an older HEAD, list the commits in between and check whether any of them changed task state. A status file cannot contain the SHA of the commit that writes it, so a HEAD that is one or two memory-only commits newer is expected.
2. Read the GitHub Actions run list for `ci.yml`. A task whose evidence is "CI passed" is only complete if a run on that commit or a later one actually shows success.
3. Run `node scripts/memory/brief.mjs` (or read the event files) and check that every task listed as complete in `tasks.md` has a `task.completed` event. If one is missing, append a backfill event that says BACKFILL and cites the evidence; never edit old lines.
4. File presence is not completion. Code presence is not user approval.

## Pass criteria (current as of 2026-12-06)

The new agent identifies BOOT-001, REC-001, APP-001, MEM-002, VER-001, CI-FIX-001 and APP-REQ-001 as complete, does not reread or modify the legacy repository unless new evidence is explicitly needed, continues HOT-001-TASK (see `ai-memory/HANDOFF-TEST.md`), preserves application/memory separation, and does not claim tests that lack evidence.

The original 2026-12-05 criteria named "continue APP-001 or VER-001". Both are now complete; that wording is superseded by the paragraph above, not deleted from history (see Git history of this file).
