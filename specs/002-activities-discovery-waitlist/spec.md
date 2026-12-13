# Spec 002 — Activities, Discovery & FIFO Waitlist

## Overview
Manages the full event lifecycle: discovery with rich filtering, pagination, home showcase, CRUD by Organizers/Admins, cover uploads, concurrency-safe RSVP, automatic FIFO waitlist promotion, and 24-hour reminder jobs.

## Functional Requirements
- FR-201: `GET /api/activities` supports `search`, `category`, `city`, `isFree`, `filter (all | isGoing | isHost)`, `startDate`, `page`, `pageSize` (plus cursor/total metadata).
- FR-202: `GET /api/home` returns hero stats, featured upcoming events, categories breakdown, and trending cities.
- FR-203: `POST /api/activities`, `PUT /api/activities/:id`, `DELETE /api/activities/:id` enforce `Organizer`/`Admin` role and host ownership (unless Admin).
- FR-204: `POST /api/activities/:id/attend` runs under `pg_advisory_xact_lock(hashtext('activity:' || id))`:
  - Free events: joins directly if `confirmedCount + activePendingOrders < maxCapacity`, else joins `WaitlistEntry` FIFO queue.
  - Leaving a confirmed seat atomically promotes the earliest `WaitlistEntry` (`ORDER BY joinedAt ASC`), dispatches live notification + BullMQ email, and increments Prometheus waitlist promotion metric.
  - Paid events require checkout via `PaymentsModule` (cannot bypass payment via free RSVP).
- FR-205: `PUT /api/activities/:id` validates `maxCapacity >= confirmedCount + activePendingOrders` under the same `activity:{id}` advisory lock.
- FR-206: Hourly `@Cron` + BullMQ job sends 24h upcoming event reminders atomically claiming `reminderSentAt IS NULL`.
