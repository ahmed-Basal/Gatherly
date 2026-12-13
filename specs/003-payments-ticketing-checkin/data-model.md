# Data Model 003 — Payments & Ticketing
- `TicketOrder`: `id (uuid)`, `activityId`, `userId`, `status (Pending | Paid | Failed | Refunded | Expired)`, `amountCents`, `currency`, `stripeSessionId (unique)`, `stripePaymentIntentId`, `checkInCode (unique)`, `checkedInAt`, `checkedInById`, `expiresAt`, `version (int)`, `createdAt`, `updatedAt`.
- `IdempotencyRecord`: `key (PK)`, `userId`, `responseJson`, `statusCode`, `createdAt`, `expiresAt`.
- `ProcessedWebhookEvent`: `eventId (PK)`, `eventType`, `processedAt`.
