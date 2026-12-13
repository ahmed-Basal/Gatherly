# Gatherly (NestJS 11 + Next.js 15) — Architecture Blueprint

> **Backend Architecture:** Feature-Modular NestJS Monolith (`backend/src/modules/<domain>/`) + `EventEmitter2`  
> **Backend Stack:** NestJS 11 · TypeScript 5.8 · Prisma 6 · PostgreSQL 17 · Redis 7 (`ioredis`) · BullMQ + Bull Board (`/admin/queues`) · Socket.IO + Redis Adapter · Native `@Sse()` · Native Auth (`@nestjs/jwt`, `@nestjs/passport`, `argon2`) · `class-validator` + `@nestjs/swagger` · `nestjs-pino` · `@nestjs/terminus` · `prom-client` · OpenTelemetry  
> **Frontend Stack:** Next.js 15 (App Router, Standalone) · React 19 · MUI v7 · Light-First Editorial Emerald + Dark Mode · TanStack Query v5 · Zustand v5 · Leaflet · `socket.io-client` · `openapi-typescript` · Zero-JWT AES-256-GCM BFF  
> **Methodology:** GitHub Spec Kit (`.specify/memory/constitution.md` + `specs/001`–`007`)

---

## 1. System Topology

```mermaid
flowchart LR
    U[Browser] -->|HTTPS + HttpOnly Cookie| WEB["Next.js 15 App Router + BFF<br/>Light-First Editorial Emerald UI<br/>AES-256-GCM Cookie · CSRF Guard"]
    WEB -->|Bearer JWT via BFF Proxy| API["NestJS 11 Modular API<br/>REST · Swagger /docs · Bull Board /admin/queues"]
    U -->|30s Opaque Ticket| WS["Socket.IO /comments<br/>+ NestJS @Sse() Stream"]
    WS --- API
    API -->|Prisma + pg_advisory_xact_lock| PG[("PostgreSQL 17")]
    API -->|BullMQ · Role Cache · Pub/Sub · GETDEL Tickets| RED[("Redis 7")]
    API -.->|Optional / Fallback| EXT["Stripe / Sandbox<br/>Brevo / Mailpit SMTP<br/>Cloudinary / StoredPhoto"]
    API -.->|OTLP + /metrics| OBS["Observability Profile<br/>Prometheus · Grafana · Jaeger · OTel Collector"]
```

---

## 2. Backend Module Boundaries (`backend/src/`)

- `config/app.config.ts` — Centralized typed configuration via `@nestjs/config`.
- `common/` — Shared infrastructure strictly isolated from `modules/*` (enforced by Jest `architecture.fitness.spec.ts`):
  - `PrismaService` (exposing `acquireActivityLock(tx, activityId)` via `pg_advisory_xact_lock`)
  - `RedisService` (exposing 30-second single-use `issueRealtimeTicket` / `redeemRealtimeTicket` via Redis `GETDEL`)
  - `MetricsService` (`prom-client` default + custom Gatherly business counters/histograms)
  - `GlobalHttpExceptionFilter`, `MetricsInterceptor`, `ApiResponseDto<T>`, `@Public()`, `@Roles()`, `@CurrentUser()`, binary magic-byte validator, slug & `GATHERLY-*` code helpers.
- `modules/auth/` — 100% Native NestJS Auth (`argon2id`, JWT access tokens, rotating DB-hashed refresh tokens with family reuse detection, email verification & password reset tokens, Redis-cached RBAC roles with protected-owner & self-demotion guards).
- `modules/activities/` — Event CRUD, global discovery filters, Home showcase, `WaitlistService` (strict FIFO promotion inside `activity:{id}` advisory lock), and cover image upload.
- `modules/payments/` — Stripe Checkout + built-in Sandbox Demo Checkout (`cs_sandbox_*`, `GATHERLY-*`), 30-minute pending seat holds, in-lock `Idempotency-Key` replay, signature-verified & PK-deduplicated webhooks, late-payment automatic refunds, venue QR check-in, and atomic admin refunds.
- `modules/comments/` — REST Q&A + Socket.IO `/comments` Gateway with `@socket.io/redis-adapter` and 30s single-use ticket auth.
- `modules/notifications/` — Notification history + NestJS `@Sse()` Redis Pub/Sub stream + `@OnEvent(...)` domain listeners for waitlist promotion, ticket confirmation, refunds, cancellations, follows, and role changes.
- `modules/profiles/` — Developer profiles, followers/following graphs, and `PhotoStorageService` (Cloudinary when configured; magic-byte validated PostgreSQL `StoredPhoto` fallback otherwise).
- `modules/admin/` — Executive KPI dashboard, event cancel/delete governance, test email diagnostics, and BullMQ `@Cron` maintenance scheduler/worker (stale pending order expiry at 35m, 24h upcoming reminders, 90d payment record cleanup, 60d read notification cleanup).
- `modules/audit/` — Global `AuditService.record(entry, tx)` committing immutable audit trails inside the same Prisma transaction as sensitive domain writes.
- `modules/mail/` — BullMQ `mail` queue worker with Brevo Transactional API v3 + Nodemailer/Mailpit SMTP fallback + production synthetic-domain guard.
- `modules/health/` — `@nestjs/terminus` `/health/live` & `/health/ready` probes + Prometheus `/metrics`.

---

## 3. Contract Synchronization

```bash
pnpm --filter @gatherly/backend export:openapi
pnpm --filter @gatherly/frontend generate:api-types
```

`backend/src/export-openapi.ts` exports `backend/openapi.v1.json` offline (46 paths) without requiring a running database, and `openapi-typescript` compiles `frontend/src/core/api/schema.d.ts`.
