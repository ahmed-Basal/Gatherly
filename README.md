<p align="center">
  <img src="docs/assets/gatherly-logo.svg" alt="Gatherly logo" width="112" height="112" />
</p>

<h1 align="center">Gatherly</h1>

<p align="center">
  <strong>Global developer meetup, concurrency-safe ticketing, real-time Q&amp;A, and community operations platform built with NestJS 11, Prisma, PostgreSQL 17, Redis/BullMQ, and Next.js 15.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/NestJS-11-E0234E?style=for-the-badge&logo=nestjs&logoColor=white" alt="NestJS 11" />
  <img src="https://img.shields.io/badge/Next.js-15-0F241C?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/Prisma-6-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma 6" />
  <img src="https://img.shields.io/badge/PostgreSQL-17-336791?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL 17" />
  <img src="https://img.shields.io/badge/Redis-7%20%2B%20BullMQ-DC382D?style=for-the-badge&logo=redis&logoColor=white" alt="Redis 7 & BullMQ" />
  <img src="https://img.shields.io/badge/Playwright-E2E%20Verified-059669?style=for-the-badge&logo=playwright&logoColor=white" alt="Playwright E2E" />
</p>

<p align="center">
  <a href="#visual-tour">Visual Tour</a> •
  <a href="#key-engineering-highlights">Engineering Highlights</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#quick-start-docker-compose">Quick Start</a> •
  <a href="#seeded-demo-accounts">Demo Accounts</a> •
  <a href="#verification--testing">Testing</a>
</p>

---

<p align="center">
  <img src="docs/screenshots/home-light.png" alt="Gatherly Home — Light-First Editorial Emerald Theme" width="960" />
</p>

---

## Visual Tour

### Light-First Editorial Emerald & Dark Evergreen Mode
Gatherly ships with a high-contrast **Light-First Editorial Emerald** interface (`Plus Jakarta Sans` + `JetBrains Mono`) and an instant **Dark Evergreen** toggle persisted per user.

<p align="center">
  <img src="docs/screenshots/home-dark.png" alt="Gatherly Home — Dark Evergreen Mode" width="960" />
</p>

### Global Event Discovery & Interactive Map
Filter meetups across global developer hubs (London, Berlin, San Francisco, Amsterdam, Tokyo, Austin, Cairo, Toronto) by track, city, or Free/Paid pricing — or switch to the interactive Leaflet map view.

| Events Catalog | Interactive Global Map |
| :---: | :---: |
| <img src="docs/screenshots/discover.png" alt="Gatherly Discover Grid" width="470" /> | <img src="docs/screenshots/discover-map.png" alt="Gatherly Interactive Map" width="470" /> |

### Event Details, Live Socket.IO Q&A & Venue Passes
Concurrency-safe RSVP, automatic FIFO waitlist queuing, real-time Socket.IO Q&A rooms authenticated via 30-second single-use Redis tickets, and QR venue check-in passes (`GATHERLY-*`).

| Event Details & Real-Time Q&A | QR Ticket Wallet & Venue Passes |
| :---: | :---: |
| <img src="docs/screenshots/event-details.png" alt="Event Details and Live Q&A" width="470" /> | <img src="docs/screenshots/tickets-qr.png" alt="QR Venue Ticket Passes" width="470" /> |

### Admin Command Center, Organizer Studio & API Documentation
Executive KPIs, atomic event cancellation & refunds with immutable audit trails, RBAC role management, Bull Board queue operations, 1-click demo login, and live OpenAPI 3.x Swagger docs.

| Admin Command Center | 1-Click Demo Role Sign-In |
| :---: | :---: |
| <img src="docs/screenshots/admin-dashboard.png" alt="Admin Command Center" width="470" /> | <img src="docs/screenshots/login.png" alt="Sign In with One-Click Demo Roles" width="470" /> |

| Organizer Event Studio | NestJS Swagger / OpenAPI (46 Paths) |
| :---: | :---: |
| <img src="docs/screenshots/create-event.png" alt="Host a New Event Studio" width="470" /> | <img src="docs/screenshots/swagger-api.png" alt="NestJS Swagger API Docs" width="470" /> |

---

## Key Engineering Highlights

| Capability | Implementation |
| :--- | :--- |
| **Feature-Modular NestJS 11** | 10 self-contained `@Module()` domains (`auth`, `activities`, `payments`, `comments`, `notifications`, `profiles`, `admin`, `audit`, `mail`, `health`) + `EventEmitter2` decoupling, enforced by Jest **Architecture Fitness Tests**. |
| **Zero Seat Overbooking** | Every RSVP, capacity edit, checkout, webhook, and refund serializes on `SELECT pg_advisory_xact_lock(hashtext('activity:' || id))` inside Prisma interactive transactions with optimistic `version` guards and automatic FIFO waitlist promotion. |
| **100% Native NestJS Auth + Zero-JWT BFF** | Argon2id password hashing, JWT access tokens, rotating DB-hashed refresh tokens with reuse-detection family revocation, Redis-cached RBAC (`2m TTL`), protected owner guard, and an AES-256-GCM encrypted `HttpOnly` cookie BFF (`gatherly_session`) in Next.js 15 with CSRF origin verification. |
| **Real-Time & Durable Queues** | Socket.IO `/comments` with `@socket.io/redis-adapter`, NestJS `@Sse()` `/api/notifications/stream` with Redis Pub/Sub (both using atomic Lua single-use 30s Redis tickets — zero JWTs in query strings), BullMQ workers, `@nestjs/schedule` cron jobs, and **Bull Board** at `/admin/queues`. |
| **Zero-Key Local Experience** | Works immediately out of the box without paid keys: built-in **Sandbox Demo Checkout** (`cs_sandbox_*`, `GATHERLY-*` QR passes), **Mailpit** local email preview (`:8025`), and magic-byte validated PostgreSQL `StoredPhoto` fallback when Stripe, Brevo, or Cloudinary keys are omitted. |
| **Observability & Spec-Driven Delivery** | `nestjs-pino` structured logs, `@nestjs/terminus` health probes (`/health/live`, `/health/ready`), `prom-client` business metrics (`/metrics`), OpenTelemetry tracing, optional `--profile observability` (Prometheus, Grafana, Jaeger, OTel Collector), and **GitHub Spec Kit** (`.specify/memory/constitution.md` + `specs/001`–`007`). |

---

## Architecture

```mermaid
flowchart LR
    U[Browser] -->|HTTPS + HttpOnly Cookie| WEB["Next.js 15 App Router + BFF<br/>Light-First Editorial Emerald UI<br/>AES-256-GCM Session · CSRF Guard"]
    WEB -->|Bearer JWT via BFF Proxy| API["NestJS 11 Modular API<br/>REST · Swagger /docs · Bull Board /admin/queues"]
    U -->|30s Single-Use Opaque Ticket| WS["Socket.IO /comments<br/>+ NestJS @Sse() Stream"]
    WS --- API
    API -->|Prisma + pg_advisory_xact_lock| PG[("PostgreSQL 17")]
    API -->|BullMQ · Role Cache · Pub/Sub · Atomic Tickets| RED[("Redis 7")]
    API -.->|Optional / Safe Fallback| EXT["Stripe / Sandbox<br/>Brevo / Mailpit SMTP<br/>Cloudinary / StoredPhoto"]
    API -.->|OTLP + /metrics| OBS["--profile observability<br/>Prometheus · Grafana · Jaeger · OTel"]
```

See [ARCHITECTURE.md](ARCHITECTURE.md) and [specs/README.md](specs/README.md) for full module boundaries, data models, and Spec Kit documentation.

---

## Quick Start (Docker Compose)

```bash
cp .env.example .env

# Core stack: PostgreSQL 17, Redis 7, Mailpit, NestJS API (:5000), Next.js Web (:3000)
docker compose up --build

# Full observability stack (+ Prometheus :19090, Grafana :3001, Jaeger :16686, OTel Collector)
docker compose --profile observability up --build
```

### Local Service URLs

| Service | URL |
| :--- | :--- |
| **Web App (Next.js 15)** | http://localhost:3000 |
| **NestJS API Swagger Docs** | http://localhost:5000/docs |
| **Bull Board Queue Dashboard** | http://localhost:5000/admin/queues (`admin` / `gatherly_admin_queues`) |
| **Health Probes & Prometheus Metrics** | http://localhost:5000/health/ready · http://localhost:5000/metrics |
| **Mailpit Email Preview UI** | http://localhost:8025 |
| **Grafana / Prometheus / Jaeger** *(observability profile)* | `:3001` · `:19090` · `:16686` |

---

## Seeded Demo Accounts

All 4 pre-seeded accounts share the password **`Gatherly@2026!`** and support **1-click sign-in** on `/login`:

| Role | Email | Username | Permissions & Flows |
| :--- | :--- | :--- | :--- |
| **Admin (Owner)** | `admin@gatherly.dev` | `alex_admin` | Command Center KPIs, RBAC manager (owner-protected), atomic refunds, event cancel/delete, audit logs, email test |
| **Organizer** | `organizer@gatherly.dev` | `maya_organizer` | Create/edit meetups (8 global hub presets), cover upload, door QR ticket check-in scanner |
| **Moderator** | `moderator@gatherly.dev` | `liam_moderator` | Community Moderator badge in live Q&A threads, attendee RSVP & tickets |
| **Attendee** | `user@gatherly.dev` | `sara_dev` | Discover feed, global map, free RSVP / FIFO waitlist, sandbox checkout, QR ticket wallet, live alerts |

---

## Local Development (Without Docker for API/Web)

```bash
# 1. Start PostgreSQL 17, Redis 7 & Mailpit (or use local Postgres + Redis)
docker compose up -d postgres redis mailpit

# 2. Install workspace dependencies & initialize Prisma
pnpm install
pnpm --filter @gatherly/backend prisma:generate
pnpm --filter @gatherly/backend prisma:push
pnpm --filter @gatherly/backend prisma:seed

# 3. Start NestJS API & Next.js Web in separate terminals
pnpm dev:api
pnpm dev:web
```

---

## Verification & Testing

Every layer of Gatherly is covered by automated quality gates (also enforced in [`.github/workflows/ci.yml`](.github/workflows/ci.yml)):

```bash
# Backend unit, concurrency, security & architecture fitness tests (13 tests)
pnpm --filter @gatherly/backend test

# Backend Supertest API end-to-end integration tests (real PostgreSQL + Redis)
pnpm --filter @gatherly/backend test:e2e

# Export OpenAPI 3.x spec (46 paths) & regenerate frontend TypeScript types
pnpm openapi:sync

# Frontend typecheck, ESLint, production build & Playwright E2E
pnpm --filter @gatherly/frontend typecheck
pnpm --filter @gatherly/frontend lint
pnpm --filter @gatherly/frontend build
pnpm --filter @gatherly/frontend test:e2e
```
