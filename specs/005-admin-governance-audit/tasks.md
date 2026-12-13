# Tasks 005 — Admin Governance, Analytics & Audit Trail
- [x] Define `AuditLog` in Prisma schema with indexes on `(action, createdAt)` and `(entityType, entityId)`.
- [x] Implement `AuditService.record(tx, ...)` used across Auth, Activities, Payments, and Admin.
- [x] Implement Admin dashboard KPIs, activity cancel/delete, test email, and Bull Board protection.
