# Spec 008 — Production Hardening, EventHub Midnight UI Parity & Retrospective

## Overview
Addresses all findings from the `v1.0` engineering retrospective (`docs/RETROSPECTIVE.md`): brings the **Gatherly** web UI to 100% visual & structural parity with EventHub's Midnight Electric aesthetic in Global English, adds real track analytics and trending sort APIs on the NestJS backend, and verifies concurrent RSVP locking under parallel load.

## Requirements
- **FR-801 (Backend Track Analytics):** `GET /api/admin/dashboard` returns `trackAnalytics[]` (`track`, `eventsCount`, `attendeesCount`, `revenueCents`).
- **FR-802 (Backend Sorting):** `GET /api/activities` accepts `sortBy` (`trending | soonest | price_asc | newest`).
- **FR-803 (Concurrency Race E2E):** Supertest E2E suite executes parallel `Promise.all` RSVPs against a 1-remaining-seat event and asserts exactly 1 confirmed seat and FIFO waitlist ordering for all remaining callers.
- **FR-804 (EventHub Midnight Electric Global English UI):** Dark Midnight `#0A0E1A` default theme with `#0EA5E9` Sky / `#14B8A6` Teal / `#F59E0B` Amber / `#F43F5E` Rose tokens (plus Light mode toggle), Flagship Meetup Pass with countdown, Discover Hot Trending + Mini-Calendar sidebar, Details gradient attendee header + Show Map toggle + Socket.IO status badge, Admin Track Analytics progress bars + RBAC checkboxes, Profile glowing portrait + vertical tabs, and 3-column Footer.
