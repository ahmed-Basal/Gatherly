# Plan 005 — Admin Governance, Analytics & Audit Trail
- `backend/src/modules/audit/`: `audit.module.ts`, `audit.service.ts` (`record(tx, entry)`), `audit.controller.ts`, `dto/*`.
- `backend/src/modules/admin/`: `admin.module.ts`, `admin.controller.ts`, `admin.service.ts`, `dto/*`.
- `@bull-board/nestjs` + `@bull-board/express` + `@bull-board/api` configured in `AppModule` with Basic Auth middleware on `/admin/queues`.
