# Data Model 002 — Activities & Waitlist
- `Activity`: `id (uuid)`, `slug (unique)`, `title`, `description`, `category`, `date`, `city`, `venue`, `latitude`, `longitude`, `maxCapacity`, `priceCents (int)`, `currency (USD)`, `coverImageUrl`, `isCancelled`, `reminderSentAt`, `version (int)`, `hostId`, `createdAt`, `updatedAt`.
- `ActivityAttendee`: composite PK `(activityId, userId)`, `isHost`, `joinedAt`.
- `WaitlistEntry`: `id (uuid)`, `activityId`, `userId`, `joinedAt`, unique `(activityId, userId)`.
