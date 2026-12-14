<p align="center">
  <img src="docs/assets/gatherly-logo.svg" alt="Gatherly logo" width="112" height="112" />
</p>

<h1 align="center">Gatherly</h1>

<p align="center">
  <strong>Global developer meetup, concurrency-safe ticketing, real-time Q&amp;A, and community operations platform built with NestJS 11, Prisma, PostgreSQL 17, Redis/BullMQ, and Next.js 15.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/NestJS-11-E0234E?style=for-the-badge&logo=nestjs&logoColor=white" alt="NestJS 11" />
  <img src="https://img.shields.io/badge/Next.js-15-0A0E1A?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/Prisma-6-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma 6" />
  <img src="https://img.shields.io/badge/PostgreSQL-17-336791?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL 17" />
  <img src="https://img.shields.io/badge/Redis-7%20%2B%20BullMQ-DC382D?style=for-the-badge&logo=redis&logoColor=white" alt="Redis 7 & BullMQ" />
  <img src="https://img.shields.io/badge/Playwright-E2E%20Verified-0EA5E9?style=for-the-badge&logo=playwright&logoColor=white" alt="Playwright E2E" />
</p>

<p align="center">
  <a href="#visual-tour">Visual Tour</a> •
  <a href="#key-engineering-highlights">Engineering Highlights</a> •
  <a href="#architecture">Architecture</a> •
  <a href="docs/RETROSPECTIVE.md">Retrospective</a> •
  <a href="#quick-start-docker-compose">Quick Start</a> •
  <a href="#verification--testing">Testing</a>
</p>

---

<p align="center">
  <img src="docs/screenshots/home-dark.png" alt="Gatherly Home — Midnight Electric Theme with Flagship Meetup Pass" width="960" />
</p>

---

## Visual Tour

### Global Event Discovery, Mini-Calendar & Interactive Map
Filter meetups across global developer hubs (London, Berlin, San Francisco, Amsterdam, Tokyo, Austin, Cairo, Toronto) by Hot Trending, Soonest, Price, Saved Bookmarks, Track, City, or Date — or switch to the interactive OpenStreetMap view.

| Events Catalog & Mini-Calendar | Interactive Global Map |
| :---: | :---: |
| <img src="docs/screenshots/discover.png" alt="Gatherly Discover Catalog" width="470" /> | <img src="docs/screenshots/discover-map.png" alt="Gatherly Interactive Map" width="470" /> |

### Event Details, Real-Time Socket.IO Q&A & Developer Profiles
Full-bleed event photography, concurrency-safe RSVP & FIFO waitlist queuing, real-time Socket.IO Q&A rooms authenticated via 30-second single-use Redis tickets, and developer profiles with follow graphs.

| Event Details & Live Socket.IO Q&A | Developer Profile & Follow Graph |
| :---: | :---: |
| <img src="docs/screenshots/event-details.png" alt="Event Details and Live Q&A" width="470" /> | <img src="docs/screenshots/profile.png" alt="Developer Profile" width="470" /> |

### Admin Control Center, QR Tickets & Light Mode Toggle
Executive KPIs with live **Track Attendance & Revenue Analytics**, RBAC role checkboxes, atomic Stripe/sandbox refunds & immutable audit logs, QR venue passes (`GATHERLY-*`), 1-click demo login, and live Swagger OpenAPI docs.

| Admin Control Center & Track Analytics | QR Venue Ticket Passes |
| :---: | :---: |
| <img src="docs/screenshots/admin-dashboard.png" alt="Admin Control Center" width="470" /> | <img src="docs/screenshots/tickets-qr.png" alt="QR Venue Passes" width="470" /> |

| Host Event Studio | 1-Click Demo Role Sign-In |
| :---: | :---: |
| <img src="docs/screenshots/create-event.png" alt="Host a New Event Studio" width="470" /> | <img src="docs/screenshots/login.png" alt="Sign In with One-Click Demo Roles" width="470" /> |

| Light Mode Toggle | NestJS Swagger / OpenAPI (46 Paths) |
| :---: | :---: |
| <img src="docs/screenshots/home-light.png" alt="Gatherly Light Mode" width="470" /> | <img src="docs/screenshots/swagger-api.png" alt="NestJS Swagger API Docs" width="470" /> |

---

## Key Engineering Highlights

| Capability | Implementation |
| :--- | :--- |
| **Feature-Modular NestJS 11** | 10 self-contained `@Module()` domains (`auth`, `activities`, `payments`, `comments`, `notifications`, `profiles`, `admin`, `audit`, `mail`, `health`) + `EventEmitter2`, enforced by Jest **Architecture Fitness Tests**. |
| **Zero Seat Overbooking** | Every RSVP, capacity edit, checkout, webhook, and refund serializes on `SELECT pg_advisory_xact_lock(hashtext('activity:' || id))` inside Prisma interactive transactions with optimistic `version` guards and automatic FIFO waitlist promotion (verified under parallel `Promise.all` race tests). |
| **100% Native NestJS Auth + Zero-JWT BFF** | Argon2id password hashing, JWT access tokens, rotating DB-hashed refresh tokens with reuse-detection family revocation, Redis-cached RBAC (`2m TTL`), protected owner guard, and an AES-256-GCM encrypted `HttpOnly` cookie BFF (`gatherly_session`) in Next.js 15 with CSRF origin verification. |
| **Real-Time & Durable Queues** | Socket.IO `/comments` with `@socket.io/redis-adapter`, NestJS `@Sse()` `/api/notifications/stream` with Redis Pub/Sub (both using atomic Lua single-use 30s Redis tickets — zero JWTs in URLs), BullMQ workers, `@nestjs/schedule` cron jobs, and **Bull Board** at `/admin/queues`. |
| **Zero-Key Local Experience** | Works immediately out of the box without paid keys: built-in **Sandbox Demo Checkout** (`cs_sandbox_*`, `GATHERLY-*` QR passes), **Mailpit** local email preview (`:8025`), and magic-byte validated PostgreSQL `StoredPhoto` fallback when Stripe, Brevo, or Cloudinary keys are omitted. |
| **Observability & Spec-Driven Delivery** | `nestjs-pino` structured logs, `@nestjs/terminus` health probes (`/health/live`, `/health/ready`), `prom-client` business metrics (`/metrics`), OpenTelemetry tracing, optional `--profile observability` (Prometheus, Grafana, Jaeger, OTel Collector), **GitHub Spec Kit** (`specs/001`–`008`), and [`docs/RETROSPECTIVE.md`](docs/RETROSPECTIVE.md). |

---

## Architecture

```mermaid
flowchart LR
    U[Browser] -->|HTTPS + HttpOnly Cookie| WEB["Next.js 15 App Router + BFF<br/>Midnight Electric UI · AES-256-GCM Session · CSRF Guard"]
    WEB -->|Bearer JWT via BFF Proxy| API["NestJS 11 Modular API<br/>REST · Swagger /docs · Bull Board /admin/queues"]
    U -->|30s Single-Use Opaque Ticket| WS["Socket.IO /comments<br/>+ NestJS @Sse() Stream"]
    WS --- API
    API -->|Prisma + pg_advisory_xact_lock| PG[("PostgreSQL 17")]
    API -->|BullMQ · Role Cache · Pub/Sub · Atomic Tickets| RED[("Redis 7")]
    API -.->|Optional / Safe Fallback| EXT["Stripe / Sandbox<br/>Brevo / Mailpit SMTP<br/>Cloudinary / StoredPhoto"]
    API -.->|OTLP + /metrics| OBS["--profile observability<br/>Prometheus · Grafana · Jaeger · OTel"]
```

See [ARCHITECTURE.md](ARCHITECTURE.md), [docs/RETROSPECTIVE.md](docs/RETROSPECTIVE.md), and [specs/README.md](specs/README.md) for full module boundaries, retrospective findings, and Spec Kit artifacts.

---

## Quick Start (Docker Compose)

```bash
cp .env.example .env

# Core stack: PostgreSQL 17, Redis 7, Mailpit, NestJS API (:5000), Next.js Web (:3000)
docker compose up --build

# Full observability stack (+ Prometheus :19090, Grafana :3001, Jaeger :16686, OTel Collector)
docker compose --profile observability up --build
```

### Seeded Demo Accounts

All 4 accounts share the password **`Gatherly@2026!`** and support **1-click sign-in** on `/login`:

| Role | Email | Username | Permissions & Flows |
| :--- | :--- | :--- | :--- |
| **Admin (Owner)** | `admin@gatherly.dev` | `alex_admin` | Admin Control Center, Track Analytics, RBAC Checkboxes (owner-protected), refunds, audit logs |
| **Organizer** | `organizer@gatherly.dev` | `maya_organizer` | Create/edit meetups (8 global hub presets), cover upload, door QR ticket check-in scanner |
| **Moderator** | `moderator@gatherly.dev` | `liam_moderator` | Community Moderator badge in live Q&A threads, attendee RSVP & tickets |
| **Attendee** | `user@gatherly.dev` | `sara_dev` | Discover feed, global map, free RSVP / FIFO waitlist, sandbox checkout, QR ticket wallet |

---

## Verification & Testing

```bash
# Backend unit, concurrency, security & architecture fitness tests (13 tests)
pnpm --filter @gatherly/backend test

# Backend Supertest API end-to-end integration tests (6 tests including Promise.all concurrency race)
pnpm --filter @gatherly/backend test:e2e

# Export OpenAPI 3.x spec (46 paths) & regenerate frontend TypeScript types
pnpm openapi:sync

# Frontend typecheck, ESLint, production build & Playwright E2E
pnpm --filter @gatherly/frontend typecheck
pnpm --filter @gatherly/frontend lint
pnpm --filter @gatherly/frontend build
pnpm --filter @gatherly/frontend test:e2e
```
