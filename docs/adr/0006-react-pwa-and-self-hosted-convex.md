# 6. Ship as a React PWA first on self-hosted Convex, Postgres and S3

Date: 2026-12-28 · Status: Accepted · Context: #11

## Context

Sprout Saga started as a Flutter mobile app, but getting a mobile app through app stores slows down sharing it with family and friends. A web app can be shared immediately via a link and installed as a PWA, with native mobile apps deferred until later. The deployment is self-hosted from day one, with backups to a local NAS and Swiss Backup.

Alternatives considered:
- **Flutter Web first:** keeps one codebase for future mobile apps, but canvas rendering feels heavier on mobile browsers and `convex_flutter` has no built-in Convex Auth support (requiring hand-wired JWT handling).
- **Self-hosted Convex on SQLite + local Docker volume:** fewer containers to run locally, but PostgreSQL and S3-compatible storage with Server-Side Encryption are preferred from day one for durability, production parity, and standard backup workflows.

## Decision

- **Frontend:** **React + Vite + TypeScript PWA**, designed mobile-first and responsive for both phones and desktop. Native mobile apps come later (either wrapping the PWA with Capacitor or adding a React Native / Expo client sharing the TypeScript/Convex layer).
- **Backend & Auth:** **Self-hosted Convex** (`convex-backend`) with **self-hosted `@convex-dev/auth`** (email + password; accounts and sessions live in our own database, no Convex Cloud dependency).
- **Database:** **PostgreSQL 17** from day one (`POSTGRES_URL`), co-located with the Convex backend.
- **File storage:** **S3-compatible object storage with Server-Side Encryption (SSE)** (`AWS_S3_DISABLE_SSE=false`). Local development uses MinIO in `docker-compose.yml`.

## Consequences

- `convex/react` and `@convex-dev/auth` work natively — the hand-wired JWT workaround previously noted in #3 for `convex_flutter` is no longer needed.
- Invites (#3) are ordinary HTTPS URLs that open straight in any browser (the short code stays as a fallback).
- Push notifications (#9 / #17) must account for Web Push / PWA realities (on iOS Safari, Web Push only works after adding the app to the Home Screen) and decide on fallbacks (email / in-app) until mobile ships.
- Production self-hosting requires an HTTPS reverse proxy (e.g. Caddy or Nginx) for WebSockets, PWA install, auth cookies, and basic rate limiting on auth endpoints, plus manual setup of Convex Auth JWT keys.
- All domain specs and ADRs (`CONTEXT.md`, ADR-0001–0005) remain platform-agnostic.
