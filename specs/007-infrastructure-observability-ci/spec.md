# Spec 007 — Infrastructure, Observability & CI/CD

## Overview
Reproducible Docker Compose stack, production NestJS observability (`nestjs-pino`, `@nestjs/terminus`, `prom-client`, OpenTelemetry), and automated GitHub Actions CI pipeline.

## Functional Requirements
- FR-701: `docker-compose.yml` starts PostgreSQL 17, Redis 7, Mailpit, NestJS API, and Next.js Web by default; `--profile observability` starts Jaeger, OTel Collector, Prometheus, and Grafana with pre-provisioned dashboards and alert rules.
- FR-702: API exposes `/health/live`, `/health/ready`, `/metrics`, `/docs` (Swagger), and `/admin/queues` (Bull Board).
- FR-703: `.github/workflows/ci.yml` validates Prisma schema, builds backend & frontend, runs Jest Unit + Architecture + Supertest Integration tests (against Postgres + Redis service containers), runs Playwright E2E, and validates Docker Compose configs.
