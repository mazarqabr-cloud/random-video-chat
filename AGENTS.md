# AI agent instructions

## Ground truth

Read before every task: this file, `ai-memory/current-status.md`, `docs/product/REQUIREMENTS.md`, `ai-memory/decisions.md`, `ai-memory/tasks.md`, and the newest relevant `ai-memory/events/*.jsonl` records. The product requirements are authoritative; preserve their CONFIRMED, UNDECIDED, and NOT_RECOVERED classifications.

## Work rules

Do not modify the legacy repository `mazarqabr-cloud/4`. Do not invent or silently remove product requirements. Do not add user-facing AI functionality. Never commit credentials or secrets. The application must remain independently buildable without the memory system.

Claim only work actually performed and tests actually executed. Label assumptions and unverified work. Preserve atomic development history; do not delete or rewrite event, transcript, evidence, or decision history. Where records need correction, append a new record and explain why.

## Recording

Before editing, append a task-start record. During work, record tool activity at the greatest capture level the agent supports without retaining secrets. After work, append the result, files changed, commands and tests with exit results, failures and approaches ruled out, unresolved questions, commit SHA, and exact next steps. Update the current status and task index; never overwrite past activity records.

Capture levels: `full` (verbatim permitted content), `partial` (selected verbatim content plus omissions), `summary-only` (prose synthesized by the agent), and `metadata-only` (operation names, timestamps, identifiers, outcomes). Never represent summaries or tool metadata as a complete transcript. Prompts, responses, chain-of-thought, and hidden system content are not available for full capture unless the host supplies them independently.

An incoming agent must follow `ai-memory/HANDOFF.md` and demonstrate the relevant pending-task recovery without access to its predecessor's conversation.
