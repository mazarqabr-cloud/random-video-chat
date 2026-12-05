# Decision log

This file is append-only by section. Supersede a decision with a new section; do not rewrite history.

## MEM-001 GitHub-central memory

- Status: accepted
- Date: 2026-12-05
- Decision: use human-readable projections plus append-only JSONL events and evidence committed with code.
- Reason: model/platform neutral, reviewable, branchable, and available to an independent agent.
- Limitation: agents cannot guarantee hidden prompts, reasoning, or third-party tool transcripts. Every event declares capture quality.

## ARC-001 clean reconstruction

- Status: accepted
- Date: 2026-12-05
- Decision: retain the confirmed web-first TypeScript modular-monolith architecture but reimplement cleanly rather than copy the audited legacy source.
- Reason: the legacy audit identifies security defects and incomplete modules.

## ARC-002 external services behind ports

- Status: accepted
- Date: 2026-12-05
- Decision: LiveKit, Redis matching, object storage, geocoding, OAuth, and AI use explicit adapters. Core auth/matching/calls do not depend on AI.

## OPEN-001 production topology and retention

- Status: undecided
- Date: 2026-12-05
- Needs: production domain topology and legal/product retention windows before deployment.
