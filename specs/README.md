# Gatherly (NestJS + Next.js 15) — Spec Kit Catalog

This repository uses **GitHub Spec Kit** following Spec-Driven Development (SDD).

- **Project Constitution:** [`.specify/memory/constitution.md`](../.specify/memory/constitution.md)

## Baseline Specifications (`001` – `007`)

| ID | Domain / Module | Scope | Artifacts |
| :--- | :--- | :--- | :--- |
| **001** | [Identity, Native NestJS Auth & RBAC](001-identity-native-auth-rbac/spec.md) | `modules/auth`, `modules/mail`, Argon2, JWT + Rotating Refresh Tokens, Email Verify/Reset, Redis Role Cache, Owner-protected RBAC | [spec](001-identity-native-auth-rbac/spec.md) · [plan](001-identity-native-auth-rbac/plan.md) · [data-model](001-identity-native-auth-rbac/data-model.md) · [tasks](001-identity-native-auth-rbac/tasks.md) |
| **002** | [Activities, Discovery & FIFO Waitlist](002-activities-discovery-waitlist/spec.md) | `modules/activities`, `pg_advisory_xact_lock`, Optimistic `version`, RSVP & FIFO Waitlist Promotion, 24h BullMQ Reminders | [spec](002-activities-discovery-waitlist/spec.md) · [plan](002-activities-discovery-waitlist/plan.md) · [data-model](002-activities-discovery-waitlist/data-model.md) · [tasks](002-activities-discovery-waitlist/tasks.md) |
| **003** | [Payments, Ticketing, Webhooks & Check-In](003-payments-ticketing-checkin/spec.md) | `modules/payments`, Stripe + Sandbox (`GATHERLY-*`), 30m holds, In-Lock Idempotency, Late-Payment Auto-Refund, QR Check-In, Admin Refunds | [spec](003-payments-ticketing-checkin/spec.md) · [plan](003-payments-ticketing-checkin/plan.md) · [data-model](003-payments-ticketing-checkin/data-model.md) · [tasks](003-payments-ticketing-checkin/tasks.md) |
| **004** | [Community Real-Time Q&A, Alerts & Profiles](004-community-realtime-profiles/spec.md) | `modules/comments` (Socket.IO + Redis Adapter), `modules/notifications` (`@Sse()` + Redis Pub/Sub), `modules/profiles` (Cloudinary + `StoredPhoto`, Followers) | [spec](004-community-realtime-profiles/spec.md) · [plan](004-community-realtime-profiles/plan.md) · [data-model](004-community-realtime-profiles/data-model.md) · [tasks](004-community-realtime-profiles/tasks.md) |
| **005** | [Admin Governance, Analytics & Audit Trail](005-admin-governance-audit/spec.md) | `modules/admin`, `modules/audit` (Atomic tx staging), Executive KPIs, Bull Board (`/admin/queues`), Admin Email Test | [spec](005-admin-governance-audit/spec.md) · [plan](005-admin-governance-audit/plan.md) · [data-model](005-admin-governance-audit/data-model.md) · [tasks](005-admin-governance-audit/tasks.md) |
| **006** | [Web Frontend (Next.js 15 BFF + Emerald UI)](006-web-bff-emerald-ui/spec.md) | `frontend/`: Zero-JWT AES-256-GCM BFF, Light-First Editorial Emerald + Dark Mode, 8 UI modules, OpenAPI codegen, Playwright E2E | [spec](006-web-bff-emerald-ui/spec.md) · [plan](006-web-bff-emerald-ui/plan.md) · [tasks](006-web-bff-emerald-ui/tasks.md) |
| **007** | [Infrastructure, Observability & CI/CD](007-infrastructure-observability-ci/spec.md) | Docker Compose (Core + `--profile observability`), Pino, Terminus, Prometheus, Grafana, Jaeger, OTel Collector, GitHub Actions CI | [spec](007-infrastructure-observability-ci/spec.md) · [plan](007-infrastructure-observability-ci/plan.md) · [tasks](007-infrastructure-observability-ci/tasks.md) |
