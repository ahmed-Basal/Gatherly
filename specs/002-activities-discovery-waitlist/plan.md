# Plan 002 — Activities, Discovery & FIFO Waitlist
- `backend/src/modules/activities/`: `activities.module.ts`, `activities.controller.ts`, `home.controller.ts`, `activities.service.ts`, `waitlist.service.ts`, `reminders.processor.ts`, `dto/*`.
- Uses `AdvisoryLockService.withActivityLock(tx, activityId)` for all capacity, attendance, and waitlist mutations.
- Emits `activity.updated`, `activity.cancelled`, `waitlist.promoted` domain events via `EventEmitter2` so `NotificationsModule` and `MailModule` stay cleanly decoupled.
