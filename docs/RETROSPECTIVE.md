# Gatherly — Engineering Retrospective (`v1.0 → v1.1`)

**Date:** 2026-12-14  
**Scope:** Full rebuild of DevMeet Egypt (`.NET 11` VSA) into **Gatherly** (**NestJS 11 Feature-Modular Monolith + Prisma 6 + PostgreSQL + Redis/BullMQ + Next.js 15 Zero-JWT BFF + GitHub Spec Kit**).

---

## 1. What Went Well (Evidence-Backed Wins)

- **Clean Idiomatic NestJS 11 Architecture:** All 10 domain modules (`auth`, `activities`, `payments`, `comments`, `notifications`, `profiles`, `admin`, `audit`, `mail`, `health`) stay encapsulated behind NestJS `@Module()` boundaries, with `src/common/` provably isolated from `src/modules/*` via Jest [`architecture.fitness.spec.ts`](../backend/test/unit/architecture.fitness.spec.ts).
- **Concurrency & Payment Integrity Verified Under Real Load:** PostgreSQL transaction-scoped advisory locks (`pg_advisory_xact_lock('activity:{id}')`), optimistic `version` tokens, 30-minute pending seat holds, in-lock `Idempotency-Key` replay, double-scan `409 Conflict`, and atomic `AuditLog` staging all pass live Supertest integration tests against real PostgreSQL & Redis.
- **Zero-JWT Browser & Real-Time Posture:** Next.js 15 BFF stores NestJS tokens inside an AES-256-GCM encrypted `HttpOnly` cookie (`gatherly_session`) with automatic server-side refresh rotation, CSRF origin validation, and route allowlisting. Socket.IO (`/comments`) and `@Sse()` (`/api/notifications/stream`) redeem 30-second single-use Redis tickets via atomic Lua `GET` + `DEL`.
- **100% Spec-Driven Coverage:** `.specify/memory/constitution.md` + `specs/001`–`008` stay synchronized with the codebase and CI gates.

---

## 2. Bugs Caught & Fixed During Live E2E Testing

| # | Root Cause Discovered | Impact Before Fix | Fix Applied |
| :--- | :--- | :--- | :--- |
| **1** | `Prisma 6.19` `Bytes` field rejected `Buffer<ArrayBufferLike>` | Backend `nest build` failed on `StoredPhoto` insert | Wrapped upload buffer in `new Uint8Array(buffer)` in `photo-storage.service.ts`. |
| **2** | `MailService.enqueueEmail` propagated SMTP `ECONNREFUSED` when local Mailpit was offline | `POST /api/auth/register` & `POST /api/payments/sandbox-complete` returned `500` | Swallowed & logged SMTP fallback errors on non-diagnostic flows while keeping `POST /api/admin/email/test` strict. |
| **3** | `RedisService.redeemRealtimeTicket` used `GETDEL` (Redis >= 6.2) | Local Windows Redis 3.x failed ticket redemption | Replaced with atomic Lua script (`GET` + `DEL`) compatible across Redis 3.x–7.x. |
| **4** | `CommentsGateway` duplicated Redis clients in `afterInit` without closing them | Jest Supertest E2E hung on open handles | Implemented `OnModuleDestroy` closing `pubClient` & `subClient`. |
| **5** | BullMQ `MailProcessor` & `MaintenanceProcessor` lacked worker error handlers | Noisy `ERR_UNHANDLED_ERROR` logs on legacy Redis | Added `@OnWorkerEvent('error')` structured NestJS Logger handlers. |
| **6** | `nest build` emitted `dist/src/main.js` (because `tsconfig.json` includes `prisma/`) | `start:prod` & `backend/Dockerfile` pointed at `dist/main.js` | Updated both `backend/package.json` and `backend/Dockerfile` to `dist/src/main.js`. |
| **7** | Visual inspection caught CartoDB `API KEY REQUIRED` map watermark & empty gradient placeholders | Maps showed watermark and event cards looked synthetic | Switched to free OpenStreetMap tiles (`tile.openstreetmap.org`), added real photography & portraits, and aligned UI to full EventHub Midnight Electric parity. |

---

## 3. Upgrades Delivered in `v1.1`

- **Backend:**
  - `GET /api/admin/dashboard` now returns live **`trackAnalytics`** (`track`, `eventsCount`, `attendeesCount`, `revenueCents`) computed directly from PostgreSQL.
  - `GET /api/activities` now supports **`sortBy`** (`trending | soonest | price_asc | newest`).
  - **Concurrent Seat-Race E2E Test** added to [`api.e2e-spec.ts`](../backend/test/e2e/api.e2e-spec.ts) firing simultaneous `Promise.all` RSVPs for 1 final seat to prove zero overbooking under real database contention.
- **Frontend (EventHub Midnight Electric Global English Parity):**
  - Deep Midnight Navy `#0A0E1A` + `#131A2D` surfaces + Electric Sky `#0EA5E9` / Neon Teal `#14B8A6` / Amber `#F59E0B` / Rose `#F43F5E` accents (with optional Light mode toggle).
  - Full-bleed photography on every event card & detail banner, real developer portrait avatars, glowing Flagship Meetup Pass with live countdown, interactive dark Mini-Calendar under the Discover Filters sidebar, EventHub-style Track Attendance & Revenue Analytics progress cards + RBAC checkboxes in Admin Control Center, glowing portrait Profile header with vertical sidebar tabs, and 3-column tech-stack Footer.

---

## 4. Recommended Next-Phase Roadmap (`v1.2+`)

| Priority | Track | Deliverable |
| :--- | :--- | :--- |
| **P1** | Backend Reliability | Versioned `prisma/migrations` SQL history + PostgreSQL **Transactional Outbox** (`OutboxEvent` table + BullMQ relay) for guaranteed at-least-once event dispatch across crashes. |
| **P1** | Backend Scale | Redis-backed `@nestjs/throttler` storage (`@nest-lab/throttler-storage-redis`) + short-TTL Redis response caching on `/api/home` & `/api/activities` with tag invalidation. |
| **P1** | API Contract | Explicit `@ApiProperty()` Swagger response DTO classes on every controller so `openapi-typescript` generates full response schemas (not just paths/inputs). |
| **P2** | Frontend Perf & UX | True Next.js 15 Server Components (`HydrationBoundary`) for Home/Discover/Event Details with per-event OpenGraph metadata, plus camera QR scanning (`html5-qrcode`) and `.ics` calendar export. |
