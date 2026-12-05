# Recovered product requirements

Classification reflects evidence recovered from `mazarqabr-cloud/4` through 2026-12-05. The legacy repository remains read-only. `CONFIRMED` means directly specified by the user or marked decided/approved in the legacy history. `UNDECIDED` means designed or proposed without recovered approval. `NOT RECOVERED` means the evidence does not establish an answer. `PROPOSED` means a technical design recorded by an agent without explicit user approval. `IMPLEMENTED` describes code on `main`; it never implies user approval.

## Stack approval status (correction appended 2026-12-06)

The "Confirmed" section below was written on 2026-12-05 and is preserved unchanged. It lists the stack (modular monolith, PostgreSQL, Redis, LiveKit, S3-compatible storage) as confirmed. The legacy evidence is more nuanced:

- Legacy `DECISIONS.md` (branch `fix/audit-issues`) marks D1 web-first single codebase, D8 provider-independent AI gateway, D9 local encrypted recording design and D10 free-first development as **Decided**.
- The same file marks D2 Next.js, D3 NestJS modular monolith, D4 PostgreSQL, D5 Redis, D6 WebRTC + LiveKit, D7 S3-compatible storage, D11 punishment ladder, D12 rolling archive of 10, D13 key management and D14 capability test matrix as **Proposed (pending approval)**.
- Legacy `TASKS.md` records "User approved architecture + roadmap; Phase 2 authorized (stage 1 only)". Legacy `project-management/PROJECT_CONTEXT.md` §8 states that the D2/D3 status labels in `DECISIONS.md` are stale and that both were shipped.

Interpretation for agents: treat the overall architecture and roadmap (including D2-D7) as **CONFIRMED by the recorded user approval in legacy `TASKS.md`**, but the individual items still listed under legacy "Pending approvals" (LiveKit self-host vs cloud, provider selections, punishment ladder, archive size default, key management, capability test matrix) remain **UNDECIDED** for any detail beyond the approved architecture. The rolling archive default of 10 appears in the product vision (`PROJECT_MASTER.md` scope) as a requirement while D12 marks the number itself as pending; treat "configurable rolling archive" as CONFIRMED and "default = 10" as CONFIRMED in scope text but pending formal approval. Do not add stack items beyond these.

## Confirmed

- A production-quality, simple, responsive random one-to-one video chat web application for phones and computers; PWA-capable; future wrappers reuse the web app and backend.
- Accounts support Google OpenID Connect and username/password, profile, settings, sessions, sign-out, short-lived access tokens, hashed rotating refresh tokens, and roles `user`/`admin`.
- Multilingual UI detects device language, falls back to English when unavailable or unsupported, supports persistent manual override and return to automatic mode, and can add locales without changing core logic. Persian `fa` and Kyrgyz `ky` are required. Persian, Arabic, and Hebrew use RTL.
- One-time location resolution after sign-in, no continuous tracking, manual update, graceful revoked-permission handling. Matching requires country; region and city are optional cascading filters.
- Filters affect only the next match. Matching prevents self-match, duplicates, races, and stale entries.
- Secure one-to-one WebRTC calls use LiveKit rooms/tokens; camera/microphone permissions, mute, camera toggle/switch, end, disconnect, and reconnection are required.
- Each participant automatically records a composed local+remote conversation on their own device. AES-GCM encryption, wrapped on-device keys, OPFS when supported and IndexedDB fallback, interruption/quota recovery, and a platform capability adapter are required. Browser iOS background recording is not supported and must not be claimed.
- A configurable rolling archive defaults to 10 complete ordinary conversations. Failed/incomplete recordings do not count. Evidence for active reports is protected from deletion.
- User-controlled passphrase-encrypted archive backup/restore includes recordings and wrapped keys, verifies integrity, never sends keys to the server, and warns that losing both backup and passphrase makes recovery impossible.
- Reporting selects a recent conversation and violation category, accepts optional text, identifies the matched participant, retrieves recording evidence automatically, uses a short-lived upload URL, and prevents duplicate/abusive reports.
- AI may assist moderation through a replaceable provider gateway. Sensitive/uncertain cases require human review; AI does not independently punish. Appeals, auditable actions, editable violation categories, configurable punishment rules, and an admin panel are required.
- The admin AI assistant is a confirmed legacy product requirement, unlike other user-facing AI. It cannot exceed the acting admin's permissions, sensitive changes require confirmation, and all actions are audited. AI is never required for auth, matching, or calling.
- REST is versioned under `/api/v1`; WebSocket events under `/ws/v1`; backend is a modular monolith; PostgreSQL stores durable relational data, Redis holds presence/matching temporary state, S3-compatible storage holds private evidence.
- The AI project memory is development-only, centrally stored in this same repository, logically and operationally separated from application runtime.

## Undecided

- Exact hosting vendors and free-tier plans.
- Self-hosted LiveKit versus LiveKit Cloud.
- Final production frontend/API domain topology and consequently exact cookie `SameSite`/domain policy.
- Exact numerical evidence, audit, account-deletion, and expired-token retention periods.
- Whether a refresh race grace period is acceptable.
- The proposed default punishment ladder: 24 hours, 48 hours, one month, permanent.
- Whether the full legacy locale list beyond explicitly confirmed `en`, `fa`, and `ky` is a launch commitment. The architecture registers that recovered list, but translation completeness is not falsely claimed.
- Paid gender filtering, subscriptions/payments, push notifications, and separately built native applications remain future/out-of-MVP ideas rather than approved current scope.
- Encryption key management details (legacy D13) and the browser capability test-matrix gate (legacy D14): proposed, pending approval.
- Evidence encryption and moderator-access protocol (legacy roadmap decision D-D) and access-token revocation/account-status model (legacy D-C).
- Hebrew canonical code `he` versus alias `iw`.

## Not recovered

- Product name shown to end users, brand identity, visual system, final UI designs, and exact copy.
- Minimum supported browser/OS versions.
- Legal jurisdiction, minimum user age, privacy/terms text, and statutory retention obligations.
- Production domains, cloud accounts, deployment region, service credentials, budgets, SLOs, and traffic assumptions.
- Whether an account may exist with only Google identity and no password after onboarding. Legacy flow says Google then optional password, while the endpoint sketch is ambiguous.
- Exact geocoding provider and authoritative country/region/city dataset.
- Evidence media format, maximum upload size, and final moderation model/provider.

## Implementation status

Code exists on `main` for API modules (auth, users, location, matching, calls, reporting, moderation, admin, AI gateway), the web app (i18n, RTL, encrypted recording engine, call engine, PWA) and shared contracts (commits `d552a66`..`c637582`). Existence of code is **not** verification. Only CI run #8 on `c637582` has passed; no browser, device, LiveKit, or deployment test has been recorded. A requirement-to-implementation-to-test trace is a pending task (see `ai-memory/tasks.md`).

## Source evidence

- Legacy `PROJECT_MASTER.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `LOCALIZATION.md`, `SECURITY.md`, `DATA_RETENTION.md`, `MODERATION_POLICY.md`, `API_CONTRACTS.md`, `PLATFORM_COMPATIBILITY.md`, `PWA_ARCHITECTURE.md`, `TASKS.md`, and `docs/database/STAGE_3_1_1_FINAL_DESIGN.md`.
- Legacy `project-management/PROJECT_CONTEXT.md`, `PROJECT_DISCOVERY_REPORT.md`, `VERIFIED_AUDIT_REPORT.md`, and `REMEDIATION_ROADMAP.md` on branch `fix/audit-issues` (the legacy canonical branch per `PROJECT_CONTEXT.md`).
- Legacy branch history: `main` at `66e41a942d8b08d773941a619e4c2617a9519741`; audited implementation branch `fix/audit-issues` at `944b3f09f4abf656002d9843e852a340cdb51748`.
- The legacy final audit classifies it as an early foundation with partially implemented auth/database, a frontend skeleton, and missing core domain implementations. Old code is evidence, not code to copy blindly.
