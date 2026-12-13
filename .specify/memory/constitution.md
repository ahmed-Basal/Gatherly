# Gatherly (NestJS + Next.js 15) Constitution

## Core Principles

### I. Feature-Modular NestJS Architecture (NON-NEGOTIABLE)
The NestJS 11 backend MUST follow a strict Feature-Modular Monolith architecture under `backend/src/modules/<domain>/`.
- Each domain module (`auth`, `activities`, `payments`, `comments`, `notifications`, `profiles`, `admin`, `audit`, `mail`, `health`) MUST be a self-contained NestJS `@Module()` owning its controllers, services, DTOs, guards, gateways, and BullMQ processors/schedulers.
- Cross-module collaboration MUST occur strictly through exported module services or `EventEmitter2` domain events—never by reaching into another module's private internal classes or bypassing domain invariants.
- `backend/src/common/` MUST remain completely independent of `backend/src/modules/*` (enforced by automated Jest Architecture Fitness tests).
- Controllers MUST NEVER expose raw Prisma models directly or return untyped `any` objects; all HTTP responses MUST use typed Swagger-annotated DTOs wrapped in `ApiResponse<T>` via the global response contract.

### II. Concurrency Safety, Advisory Locking & Payment Integrity (NON-NEGOTIABLE)
No seat may ever be oversold, no waitlist entry double-promoted, and no attendee charged without a ticket.
- All concurrency-sensitive mutations on event capacity, attendance, waitlists, checkouts, refunds, and Stripe webhooks MUST run inside a Prisma interactive transaction (`prisma.$transaction`) that acquires the single canonical transaction-scoped PostgreSQL advisory lock `activity:{activityId}` via `SELECT pg_advisory_xact_lock(hashtext('activity:' || $1))`.
- `Activity` and `TicketOrder` MUST carry explicit optimistic concurrency `version` counters checked on mutation and handled gracefully (`409 Conflict` or idempotent replay).
- `Idempotency-Key` checks for checkout MUST be verified inside the `activity:{id}` lock; Stripe webhooks MUST deduplicate atomically via `ProcessedWebhookEvent` primary key.
- External Stripe API calls (`checkout.sessions.create`, `refunds.create`) MUST execute outside database transactions using deterministic Stripe idempotency keys (`checkout:{orderId}`, `refund:{paymentIntentId}`).
- Pending checkouts reserve seats for 30 minutes and are expired after 35 minutes by the BullMQ/Scheduler `ExpireStalePendingOrders` job; late paid webhooks arriving after expiry MUST trigger an automatic Stripe refund.

### III. Native NestJS Auth, Zero-JWT Browser Posture & RBAC (NON-NEGOTIABLE)
Browser JavaScript MUST NEVER store or read raw JWT access or refresh tokens.
- Authentication is 100% native to NestJS (`@nestjs/jwt` + `@nestjs/passport` + `argon2` + rotating DB-hashed refresh tokens with reuse detection + email verification & password reset tokens).
- The Next.js 15 BFF (`/api/auth/*`, `/api/proxy/[...path]`) MUST store NestJS tokens inside an AES-256-GCM encrypted `HttpOnly; SameSite=Lax` cookie (`gatherly_session`), transparently refresh expired access tokens server-side, validate CSRF `Origin`/`Sec-Fetch-Site` headers on mutating requests, enforce a strict route prefix allowlist (blocking `/api/payments/webhook`), reject path traversal, and enforce a 10 MB payload limit.
- Real-time endpoints (Socket.IO `/comments` and NestJS `@Sse()` `/api/notifications/stream`) MUST authenticate exclusively via 30-second single-use opaque Redis tickets (`GETDEL`)—never JWTs in query strings.
- RBAC roles (`Admin`, `Organizer`, `Moderator`, `User`) MUST be resolved from PostgreSQL and cached in Redis (2-minute TTL, explicitly invalidated on role edits). Self-demotion of the acting admin and demotion of protected owner accounts MUST always be blocked.

### IV. Atomic Auditability, Dual-Mode Fallbacks & Contract-Driven Clients
Every sensitive administrative, financial, and venue-security operation MUST leave an immutable audit trail, and clients MUST stay type-synced with OpenAPI.
- Admin event cancellation/deletion, RBAC role updates, ticket check-ins, and order refunds MUST record an `AuditLog` entry inside the exact same Prisma interactive transaction (`tx`) as the domain write.
- External integrations MUST support dual-mode operation:
  - **Payments:** Real Stripe SDK when `STRIPE_SECRET_KEY` is configured; built-in Sandbox Demo Checkout (`cs_sandbox_*`, `GATHERLY-*` check-in codes) otherwise.
  - **Email:** Brevo API / SMTP (`@nestjs-modules/mailer`) with Mailpit in local Docker; outbound delivery to synthetic domains (`test.com`, `example.com`, `.local`, `.invalid`) blocked in production.
  - **Media:** Cloudinary SDK when configured; magic-byte validated (JPG/PNG/WebP, max 5 MB) `StoredPhoto` in PostgreSQL fallback otherwise.
- Whenever backend DTOs or endpoints change, `backend/openapi.v1.json` MUST be re-exported (`pnpm --filter backend export:openapi`) and frontend types regenerated via `openapi-typescript`.

### V. Editorial Light-First Emerald Design & Global English Identity
The web experience represents **Gatherly**, a global English-only developer community & ticketing platform.
- Primary surfaces use Warm Ivory & Crisp White (`#FAFBF9`, `#FFFFFF`, `#F2F6F3`) paired with Emerald & Deep Forest Green accents (`#059669`, `#047857`, `#064E3B`), subtle 1px sage borders, clean typographic hierarchy (`Plus Jakarta Sans` + `JetBrains Mono`), and a seamless user-toggleable Dark Mode.
- Guest browsing MUST produce zero `401` console noise; write and privileged routes are cleanly gated at Next.js Middleware & Server Component boundaries.

### VI. Verification, Architecture Fitness & CI Quality Gates (NON-NEGOTIABLE)
No feature or change is complete until automated verification passes:
- **Backend:** `pnpm build`, `prisma validate`, Jest Unit + Concurrency + Architecture Fitness tests, and Supertest API Integration tests MUST pass.
- **Frontend:** `pnpm lint`, `tsc --noEmit`, `pnpm build`, and Playwright E2E specs MUST pass.
- **Docker / Infra:** `docker compose --env-file .env.example config -q` MUST validate cleanly for both core and `--profile observability`.

---

## Technology Stack

- **Backend:** NestJS 11, TypeScript 5.8, Prisma ORM 6, PostgreSQL 17, Redis 7 (`ioredis`), BullMQ (`@nestjs/bullmq`) + Bull Board (`/admin/queues`), `@nestjs/schedule`, `@nestjs/websockets` (Socket.IO + Redis Adapter), `@nestjs/jwt`, `@nestjs/passport`, `argon2`, `class-validator`, `class-transformer`, `@nestjs/swagger`, `@nestjs/throttler`, `nestjs-pino`, `@nestjs/terminus`, `prom-client`, `@opentelemetry/sdk-node`, `stripe`, `cloudinary`, `@nestjs-modules/mailer`.
- **Frontend:** Next.js 15 (App Router, `output: 'standalone'`), React 19, TypeScript 5.8, MUI v7, TanStack Query v5, Zustand v5, React Hook Form + Zod, Leaflet / React-Leaflet, `socket.io-client`, `openapi-typescript`, Playwright E2E.
- **Infrastructure & Observability:** Docker Compose (Core + `--profile observability`), Mailpit, OpenTelemetry Collector, Jaeger, Prometheus (with alert rules), Grafana (pre-provisioned dashboards), GitHub Actions CI.

**Version**: 1.0.0 | **Ratified**: 2026-12-13 | **Last Amended**: 2026-12-13
