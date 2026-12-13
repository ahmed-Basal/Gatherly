# Plan 006 — Web Frontend (Next.js 15 BFF + Light-First Editorial Emerald UI)
- `frontend/src/core/`: `bffSession.ts` (AES-256-GCM cookie crypto), `apiClient.ts`, `serverFetch.ts`, `schema.d.ts` (generated via `openapi-typescript`), `socket.ts` (Socket.IO ticket client).
- `frontend/src/theme/`: `tokens.ts` (Light Editorial Emerald + Dark Forest modes), `ThemeModeProvider.tsx`, `theme.ts` (MUI v7 custom typography, cards, chips, buttons, focus states).
- `frontend/src/modules/`: `home`, `activities`, `comments`, `payments`, `notifications`, `profiles`, `admin`, `identity`.
- `frontend/e2e/`: Playwright E2E coverage across guest browsing, auth/RBAC, RSVP/waitlist, sandbox checkout, QR check-in, and admin governance.
