# Gatherly — Product Context

- **Product:** Gatherly — Global developer meetup, concurrency-safe ticketing, FIFO waitlist, live Q&A, and community operations platform.
- **Audience:** Software engineers, tech community organizers, moderators, and platform administrators worldwide (Global English-only).
- **Primary Surfaces:**
  - **Home (`/`):** Persuade & showcase — high-contrast midnight hero with Flagship Meetup Pass + live countdown timer + Hottest Meetups grid.
  - **Discover (`/activities`):** Operate — search, Hot Trending / Soonest / Price sort, Cards & Leaflet Map view, Price & Saved filters, right-hand Filters sidebar + interactive Mini-Calendar.
  - **Event Details (`/activities/[id]`):** Operate & Community — full-bleed photo hero banner, instant RSVP / FIFO waitlist / paid checkout, venue map toggle, attendee roster, live Socket.IO Q&A.
  - **Admin Control Center (`/admin`):** Operate — 4 glowing top-accent KPI cards, Track Attendance & Revenue Analytics progress cards, RBAC role checkboxes, Orders & Refunds, Events Moderation, Audit Logs.
  - **Profiles (`/profiles/[username]`):** Community — glowing circular portrait ring, Followers/Following counters, vertical sidebar tabs (`About`, `Photos`, `Events`, `Followers`, `Following`).
  - **Tickets (`/tickets`) & Host Studio (`/createActivity`):** Operate — QR venue passes (`GATHERLY-*`), organizer door check-in desk, event creation with global city presets.
- **Technical Stack:** Next.js 15 App Router + Zero-JWT AES-256-GCM BFF + MUI v7 + TanStack Query v5 + Leaflet + Socket.IO + SSE connected to NestJS 11 + Prisma + PostgreSQL + Redis/BullMQ.
