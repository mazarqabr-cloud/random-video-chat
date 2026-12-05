# Random Video Chat

A web-first, multilingual random one-to-one video chat platform. The application lives in `apps/` and `packages/`; development-only agent memory lives in `ai-memory/` and `scripts/`.

**Status:** reconstruction is in progress. This file is not a claim that the recovered product is complete or production-ready.

## Application scope

The recovered specification and its evidence live in `docs/product/`. Persian, Kyrgyz, and English; responsive phone and desktop layouts; RTL where required; automatic language detection with English fallback; manual language selection; and an extensible locale catalogue.

## Agent handoff

All coding agents must read `AGENTS.md`, `ai-memory/current-status.md`, `docs/product/REQUIREMENTS.md`, `ai-memory/decisions.md`, and the newest entries in `ai-memory/events/` before changing files. Record actual work, errors, tests, tool activity, and continuation instructions after every task.

The memory system is development tooling only. It is not an application feature and must not be imported by application code.
