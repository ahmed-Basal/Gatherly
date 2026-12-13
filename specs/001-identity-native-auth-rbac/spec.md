# Spec 001 — Identity, Native NestJS Auth & RBAC

## Overview
Gatherly implements 100% native NestJS authentication and authorization without external IDP dependencies (`@nestjs/jwt`, `@nestjs/passport`, `argon2`, Redis role cache, and PostgreSQL-persisted rotating refresh tokens).

## User Stories
- **US-1.1 Registration & Verification:** Users sign up with email, username, display name, and strong password (hashed via Argon2id). A time-limited verification token is queued via BullMQ (`mail` queue) and sent via Brevo/Mailpit.
- **US-1.2 Login & Token Rotation:** Users authenticate with email or username + password, receiving a 15m JWT access token and a 7d rotating refresh token (SHA-256 hash stored in `RefreshToken` table). Refresh token reuse invalidates the entire token family.
- **US-1.3 Password Recovery:** Users request a password reset email (`/api/auth/forgot-password`) and complete reset (`/api/auth/reset-password`) with a 1-hour single-use hashed token, revoking all active refresh tokens.
- **US-1.4 RBAC & Protected Owner Guard:** Four roles (`Admin`, `Organizer`, `Moderator`, `User`) stored in PostgreSQL and cached in Redis (2m TTL). Admins can list users (`GET /api/admin/users`) and update roles (`POST /api/admin/users/:username/roles`), while self-demotion and protected owner demotion (`admin@gatherly.dev`) are strictly forbidden.
- **US-1.5 Current Account:** `GET /api/account` returns the authenticated user profile, roles, and photo URL without leaking password hashes.

## Functional Requirements
- FR-101: All mutating auth endpoints rate-limited via `@nestjs/throttler` (Redis storage).
- FR-102: `JwtAuthGuard` is global (`APP_GUARD`); public endpoints explicitly use `@Public()`.
- FR-103: `RolesGuard` reads roles from Redis cache (`role_cache:{userId}`, 120s TTL) falling back to Prisma, invalidated immediately on role update.
- FR-104: Role updates stage an `AuditLog` (`UserRolesUpdated`) in the exact same Prisma transaction.
