# Spec 006 — Web Frontend (Next.js 15 BFF + Light-First Editorial Emerald UI)

## Overview
Full-featured global English **Gatherly** web application built with Next.js 15 App Router, Zero-JWT BFF, MUI v7, TanStack Query, Leaflet Map, Socket.IO, and an elevated **Light-First Editorial Emerald** design system with seamless Dark Mode toggling.

## Functional Requirements
- FR-601: Zero-JWT BFF (`/api/auth/login`, `/api/auth/register`, `/api/auth/logout`, `/api/auth/session`, `/api/proxy/[...path]`) stores NestJS tokens inside an AES-256-GCM encrypted `HttpOnly` cookie (`gatherly_session`), transparently rotates tokens on `401`, validates `Origin`/`Sec-Fetch-Site` CSRF headers, blocks `/api/payments/webhook` and path traversal, and caps payloads at 10 MB.
- FR-602: Light-First Editorial Emerald design tokens (`#FAFBF9` warm ivory canvas, `#FFFFFF` elevated cards, `#059669` Emerald primary, `#064E3B` Deep Forest ink/accents, soft sage borders, crisp status pills, `Plus Jakarta Sans` + `JetBrains Mono`) with a persistent Light/Dark mode toggle in the NavBar.
- FR-603: Complete page suite: Home (`/`), Events Discovery + Interactive Map (`/activities`), Event Details + Real-Time Socket.IO Q&A + RSVP/Waitlist/Checkout (`/activities/[id]`), Organizer Create/Edit (`/createActivity`, `/manage/[id]`), Payment Sandbox Checkout & Success (`/payment/checkout`, `/payment/success`), My Tickets & QR Check-In Pass (`/tickets`), Profiles & Followers (`/profiles/[username]`), Admin Command Center (`/admin`), Auth pages (`/login` with 1-click Demo Role cards, `/register`, `/forgot-password`, `/reset-password`).
- FR-604: Zero `401` console noise for guest browsing; `middleware.ts` cleanly guards `/createActivity`, `/manage`, `/admin`, `/tickets`.
