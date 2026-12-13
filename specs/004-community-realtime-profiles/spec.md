# Spec 004 — Community Real-Time Q&A, Alerts & Profiles

## Overview
Real-time event Q&A via Socket.IO + Redis Adapter, real-time user notifications via NestJS `@Sse()` + Redis Pub/Sub, and developer profiles with following graphs and Cloudinary/PostgreSQL `StoredPhoto` media handling.

## Functional Requirements
- FR-401: `POST /api/comments/ticket` & `POST /api/notifications/ticket` mint 30-second single-use opaque Redis tickets (`GETDEL`) so neither Socket.IO nor EventSource passes JWTs in query parameters.
- FR-402: Socket.IO `/comments` gateway joins `activity:{id}` rooms, validates payloads, persists `Comment` in PostgreSQL, and broadcasts `ReceiveComment` across instances via `@socket.io/redis-adapter`.
- FR-403: `GET /api/notifications/stream?ticket=...` streams RxJS `MessageEvent`s subscribed to Redis channel `notifications:{userId}`; `GET /api/notifications`, `POST /api/notifications/:id/read`, `POST /api/notifications/read-all` manage notification history; daily BullMQ job prunes read notifications > 60 days.
- FR-404: `ProfilesModule` exposes `GET /api/profiles/:username`, `PUT /api/profiles`, `GET /api/profiles/:username/activities`, `POST /api/profiles/:username/follow`, `GET /api/profiles/:username/follow-list`, `POST /api/profiles/add-photo`, `PUT /api/profiles/:photoId/setMain`, `DELETE /api/profiles/:photoId/photos`, `GET /api/profiles/photos/:id/image`.
- FR-405: Image uploads validate binary magic bytes (JPEG, PNG, WebP, max 5 MB) and upload to Cloudinary when configured or persist to `StoredPhoto` table automatically.
