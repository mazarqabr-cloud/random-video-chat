# AI agent instructions

## Start here (new conversation, no history)

1. Read this file to the end.
2. Read `ai-memory/current-status.md`, then `ai-memory/tasks.md`. The "Exact next action" in `tasks.md` is your task unless the user says otherwise.
3. Do the stale-state check in `ai-memory/HANDOFF.md` before trusting either file.
4. Read `docs/product/REQUIREMENTS.md` and `ai-memory/decisions.md` before any product or architecture change.
5. Read the newest files in `ai-memory/events/`, or run `node scripts/memory/brief.mjs`.
6. Append a `handoff.recovered` event, then work.

Simplest continuation procedure for the user: open a new conversation and say "Continue the project in https://github.com/mazarqabr-cloud/random-video-chat (branch main). Read AGENTS.md first." Nothing else is required. GitHub cannot restart an agent by itself after an execution limit; a human must start the new conversation.

## Ground truth

Read before every task: this file, `ai-memory/current-status.md`, `docs/product/REQUIREMENTS.md`, `ai-memory/decisions.md`, `ai-memory/tasks.md`, and the newest relevant `ai-memory/events/*.jsonl` records. The product requirements are authoritative; preserve their CONFIRMED, UNDECIDED, and NOT_RECOVERED classifications.

Status labels used across project records:

- CONFIRMED: stated by the user, or marked Decided/approved in legacy history.
- PROPOSED: designed by an agent, no recovered user approval.
- IMPLEMENTED: code exists on `main`. Never implies approval or runtime verification.
- UNDECIDED: needs a user decision.
- NOT RECOVERED: evidence does not establish an answer.

## Work rules

Do not modify the legacy repository `mazarqabr-cloud/4`. Do not invent or silently remove product requirements. Do not add user-facing AI functionality. Never commit credentials or secrets. The application must remain independently buildable without the memory system.

Claim only work actually performed and tests actually executed. Label assumptions and unverified work. Preserve atomic development history; do not delete or rewrite event, transcript, evidence, or decision history. Where records need correction, append a new record and explain why.

After every push to `main`, check the GitHub Actions run list for `ci.yml`. Do not call a commit green until its run shows success.

## Recording

Before editing, append a task-start record. During work, record tool activity at the greatest capture level the agent supports without retaining secrets. After work, append the result, files changed, commands and tests with exit results, failures and approaches ruled out, unresolved questions, commit SHA, and exact next steps. Update the current status and task index; never overwrite past activity records.

Agents that cannot run Node locally (GitHub-API-only sessions) may append event lines directly to a new `ai-memory/events/YYYY-MM-DD-<agent>.jsonl` file, following `ai-memory/schemas/event.schema.json`. CI runs `scripts/memory/validate.mjs` on every push and will fail on a malformed event. Never write a secret into an event; the recorder CLI redacts automatically, a direct write does not.

Capture levels: `full` (verbatim permitted content), `partial` (selected verbatim content plus omissions), `summary-only` (prose synthesized by the agent), and `metadata-only` (operation names, timestamps, identifiers, outcomes). Never represent summaries or tool metadata as a complete transcript. Prompts, responses, chain-of-thought, and hidden system content are not available for full capture unless the host supplies them independently.

An incoming agent must follow `ai-memory/HANDOFF.md` and demonstrate the relevant pending-task recovery without access to its predecessor's conversation.
