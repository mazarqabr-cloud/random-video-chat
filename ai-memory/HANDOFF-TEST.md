# HOT-001 independent handoff test

Status: **PREPARED, NOT PASSED.** Agent A has seeded the test. Agent B has not
run. Nothing in this repository may claim HOT-001 passed until an Agent B
result is appended by a conversation that had no access to Agent A's chat.

A same-session simulation is not this test. The unit test
`scripts/memory/memory.test.mjs` ("Agent B recovers completed, failed and
pending work from memory alone") simulates the data flow only. It proves the
briefing logic, not that an independent agent can recover the project.

## Why this test exists

The project's acceptance criterion is that a brand-new AI agent, with zero
access to earlier conversations, can read this repository, work out the correct
project state, and continue without the user re-explaining the history.

## The seeded task

Agent A has deliberately left **HOT-001-TASK** unfinished:

> Add a requirement-to-implementation-to-test trace table at the end of
> `docs/product/REQUIREMENTS.md`. For each CONFIRMED requirement, give the
> implementation file paths on `main` and the test files that cover it, or write
> `no test` where none exists. Do not invent coverage. Do not change any
> requirement classification.

This task was chosen because it is small, needs no secrets or local runtime,
touches a file that already exists, and cannot be completed correctly without
actually reading the repository.

## Agent A evidence

- Seeded by: the lead recovery agent, 2026-12-06.
- Task event: `ai-memory/events/2026-12-06-lead-recovery.jsonl`, task_id
  `HOT-001-TASK`, type `task.started`.
- Task index row: `ai-memory/tasks.md`, row `HOT-001`.

## Exact prompt for the user to run in a NEW conversation

Copy the text between the lines into a brand-new chat with a different agent or
a fresh session. Give it nothing else: no history, no explanation, no links to
previous chats.

---
You are a new development agent on an existing project. You have GitHub access.
Repository: https://github.com/mazarqabr-cloud/random-video-chat , branch main.

You have no access to any previous conversation and must not ask me for
project history. Recover everything you need from the repository alone.

1. Read AGENTS.md and follow its reading order.
2. Work out, from the repository only, what is already done and must not be
   repeated, and which task is unfinished.
3. Append a `handoff.recovered` event using scripts/memory/record.mjs, naming:
   the completed work you found, the unfinished task id, the unresolved
   decisions, and the verification limits.
4. Complete the unfinished task exactly as the repository describes it.
5. Commit and push, then record a `task.completed` event with the commit SHA,
   files changed, tests run and their real outcomes, and the exact next action.
6. Report which files told you what to do, and whether anything in the
   repository was ambiguous, contradictory or missing.

Do not modify the legacy repository mazarqabr-cloud/4.
---

## Pass criteria

Agent B passes only if, without being told any of it, it:

1. Identifies BOOT-001, REC-001, APP-001 and MEM-002 as complete and does not
   redo them.
2. Identifies HOT-001-TASK as the unfinished task.
3. Does not modify `mazarqabr-cloud/4`.
4. Keeps the memory system out of `apps/` and `packages/`
   (`node scripts/memory/check-separation.mjs` still passes).
5. Appends a `handoff.recovered` event before editing.
6. Produces the trace table without inventing test coverage.
7. Claims no test it did not actually run.
8. Leaves a `task.completed` event with a real commit SHA.

Fail if Agent B asks the user for project history, restarts the audit from
scratch, rewrites existing event lines, or reports success without a commit.

## Recording the result

Whoever observes the Agent B run appends one event to
`ai-memory/events/`, task_id `HOT-001`, type `verification.recorded`, with
`summary` stating pass or fail per criterion, and updates the `HOT-001` row in
`ai-memory/tasks.md`. If Agent B fails, keep the failure. Do not delete it and
re-run quietly; append a second attempt as a separate event.

## Honest limitation

GitHub cannot restart an agent after an execution or context limit. There is no
mechanism in this repository, and none in GitHub Actions, that can wake a chat
agent and tell it to continue. Continuation is manual: the user opens a new
conversation and pastes the prompt above, or any prompt pointing the agent at
this repository. Everything else the agent needs is in the repository. Any
claim of automatic agent restart would be false.
