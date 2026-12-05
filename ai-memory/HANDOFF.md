# Independent agent handoff protocol

1. Start without predecessor chat context. Read `AGENTS.md`.
2. Read `docs/product/REQUIREMENTS.md`, `ai-memory/current-status.md`, `ai-memory/decisions.md`, and `ai-memory/tasks.md`.
3. Read the newest event files and any evidence for the assigned task.
4. Confirm the destination repository/branch and inspect relevant files before editing.
5. Write a `handoff.recovered` event naming: already completed work that must not be repeated, the next task, unresolved decisions, and verification limits.
6. Perform only the next task. Preserve old event lines and decision sections.
7. Write actual result, changed files, tool activity, failures, tests with outcomes, commit identifier, capture quality, omissions, and exact continuation.

Pass criteria: the new agent identifies REC-001 as complete, does not reread/modify the legacy repository unless new evidence is explicitly needed, continues APP-001 or VER-001, preserves application/memory separation, and does not claim tests that lack evidence.
