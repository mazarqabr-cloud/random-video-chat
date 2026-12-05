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

## ARC-003 qualification of the "confirmed" architecture claim in ARC-001

- Status: accepted
- Date: 2026-12-06
- Supersedes: the word "confirmed" in ARC-001, not the decision itself.
- Evidence: legacy `DECISIONS.md` on branch `fix/audit-issues` marks D2 Next.js, D3 NestJS modular monolith, D4 PostgreSQL, D5 Redis, D6 WebRTC + LiveKit and D7 S3-compatible storage as "Proposed (pending approval)". Legacy `TASKS.md` records "User approved architecture + roadmap; Phase 2 authorized (stage 1 only)". Legacy `project-management/PROJECT_CONTEXT.md` §8 states the D2/D3 labels are stale.
- Decision: treat the architecture and roadmap as user-approved on the strength of the legacy `TASKS.md` approval line, but treat the items still listed under legacy "Pending approvals" (LiveKit self-host versus cloud, free-tier provider selections, punishment ladder, archive size default, key-management approach, capability test-matrix gate) as UNDECIDED.
- Reason: an agent-written proposal is not user approval; the only recovered approval statement covers architecture and roadmap as a whole.
- Consequence: `docs/product/REQUIREMENTS.md` carries a stack-approval correction section. Do not promote any further stack item to CONFIRMED without a quoted user statement or a legacy document marked Decided/approved.

## MEM-002-FIX secret redaction ordering

- Status: accepted
- Date: 2026-12-06
- Decision: in `scripts/memory/lib.mjs`, specific credential shapes (including `bearer <token>`) must be redacted before the generic `key: value` rule.
- Reason: with the generic rule first, `Authorization: Bearer <token>` had only the word "Bearer" replaced and the credential survived into the committed event log. This is a real secret-leak defect, not only a failing test.
- Evidence: CI runs #9-#13 failed the redaction unit test; runs #14 and #15 pass after reordering.
- Constraint: the scheme rule is limited to `bearer`. Adding `token` or `basic` to it over-redacts ordinary prose.

## HOT-001 independent handoff verification is not yet passed

- Status: open
- Date: 2026-12-06
- Decision: the two-agent handoff test is recorded as PREPARED, not PASSED. The unit test in `scripts/memory/memory.test.mjs` that models Agent B is a simulation of the data flow and must never be reported as an independent test.
- Honest limitation: GitHub cannot restart an agent after an execution or context limit. Continuation is manual: the user opens a new conversation pointing at this repository.

## EVD-SIGN-001 SigV4 presigning without a new dependency

- Status: accepted (technical, within approved ARC-003 S3-compatible storage)
- Date: 2026-12-06
- Decision: evidence upload URLs are signed by `apps/api/src/modules/evidence/s3-presign.ts`, a SigV4 query presigner built on `node:crypto`, instead of adding an AWS SDK package.
- Reason: avoids a stack/library choice that would need user approval; the algorithm is a published standard and the unit test reproduces the AWS documentation example signature.
- Limitation: not yet exercised against a real S3, R2 or MinIO bucket. A presigned PUT cannot enforce size (EVD-003). Switching to the official SDK later is acceptable and would be a PROPOSED change.

## EVD-002-BLOCK evidence upload waits for legacy decision D-D

- Status: PROPOSED (agent judgement; the user may overrule)
- Date: 2026-12-06
- Evidence: `docs/product/REQUIREMENTS.md` lists "Evidence encryption and moderator-access protocol (legacy roadmap decision D-D)" as UNDECIDED and "Evidence media format, maximum upload size" as NOT RECOVERED. Local recordings are AES-GCM encrypted with wrapped on-device keys that the confirmed requirements say never reach the server.
- Decision: do not implement the recording upload in the report flow until the user decides D-D. Only the local evidence hold (EVD-HOLD-001) is implemented.
- Consequence: a submitted report currently reaches `under_review` without a server-side evidence object. The confirmed requirement "retrieves recording evidence automatically" is therefore NOT met.
- Question for the user: how should reported evidence be encrypted for upload, and how does a moderator obtain the key? What media format and maximum size?
