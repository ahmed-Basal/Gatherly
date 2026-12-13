# Data Model 004 — Comments, Notifications & Profiles
- `Comment`: `id (uuid)`, `body`, `activityId`, `authorId`, `createdAt`.
- `Notification`: `id (uuid)`, `userId`, `type`, `title`, `message`, `link`, `isRead`, `createdAt`.
- `UserFollowing`: composite PK `(observerId, targetId)`, `createdAt`.
- `Photo`: `id (uuid)`, `userId`, `url`, `publicId`, `isMain`, `createdAt`.
- `StoredPhoto`: `id (uuid)`, `contentType`, `data (Bytes)`, `createdAt`.
