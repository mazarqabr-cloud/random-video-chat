# Architecture

## Boundaries

`apps/web` is a Next.js responsive PWA. `apps/api` is a NestJS modular monolith with `/api/v1`. PostgreSQL is authoritative; Redis owns disposable queue/presence state; LiveKit transports media; private S3-compatible storage receives report evidence only. `packages/contracts` contains transport-neutral schemas/types.

`ai-memory` and `scripts/memory` are repository development tooling. Application packages must not import them; production images and deployments exclude them.

## Security invariants

Passwords use Argon2id. Raw refresh tokens are returned only in secure HttpOnly cookies and only hashes are stored. Access tokens are short-lived. A server-side session/token version permits prompt suspension, role-change, and logout invalidation. Refresh operations lock user, family, then token and revoke the family on reuse. Origins are compared as parsed exact origins. LiveKit grants are room- and identity-scoped and short-lived. Evidence objects are private and access is audited.

On-device recording uses one random AES-256-GCM data key per recording. Web key-encryption derives a key from the recovery passphrase via PBKDF2 with a random salt. No plaintext key or passphrase is persisted. Recording chunks and metadata commit atomically; incomplete data is excluded. iOS browser background recording remains unsupported.

## Incremental delivery

Core auth/i18n/location/matching/calls can run without AI. Moderation falls back to a human queue. Integrations are ports with disabled adapters so local development does not impersonate external services. Production startup fails if mandatory secrets or origins are absent.
