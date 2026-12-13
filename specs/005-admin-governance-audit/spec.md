# Spec 005 — Admin Governance, Analytics & Audit Trail

## Overview
Executive operations command center, immutable atomic audit logs, Bull Board queue dashboard, and admin email test diagnostics.

## Functional Requirements
- FR-501: `GET /api/admin/dashboard` (Admin-only) returns KPI totals (users, events, active events, tickets sold, gross revenue cents, refunded orders, waitlist count), recent orders, top cities, and revenue breakdown.
- FR-502: `POST /api/admin/activities/:id/toggle-cancel` and `DELETE /api/admin/activities/:id` (Admin-only) perform domain mutation + atomic `AuditLog` in one Prisma transaction and dispatch notifications to attendees.
- FR-503: `POST /api/admin/email/test` sends a live test email through the configured Mail service (Brevo / SMTP / Mailpit).
- FR-504: `GET /api/admin/audit-logs` returns paginated, filterable (`action`, `actor`, `entityType`) immutable audit entries.
- FR-505: Bull Board mounted at `/admin/queues`, protected by constant-time Basic Auth (`BULL_BOARD_USER`/`BULL_BOARD_PASSWORD`).
