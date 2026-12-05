# Shared AI development memory

This is GitHub-central, development-only memory. It is not deployed with the application and has no runtime dependencies.

## Layout

- `current-status.md`: a compact, replaceable projection of the next actionable state.
- `decisions.md`: append-only decision records with status and evidence.
- `tasks.md`: task index; completed tasks must not be repeated.
- `events/`: append-only JSON Lines activity and handoff records, partitioned by UTC date.
- `schemas/`: machine-checkable event schema.
- `evidence/`: append-only verification results.
- `HANDOFF.md`: independent-agent startup protocol.

Each JSONL line is independent UTF-8 JSON. Append using a new file or Git's per-agent branch plus a merge; do not rewrite or truncate an existing log. An event's `id` is immutable. Agents must disclose capture level and omissions and must redact secrets before recording. Never paste access tokens, cookies, private conversation text, or call recordings here.

This directory records development activity only. It cannot automatically intercept other models or platforms; agents integrate it through their own adapters and declare what they actually captured.