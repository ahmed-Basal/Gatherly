# Data Model 001 — Identity & Auth

- `User`: `id (uuid)`, `email (unique)`, `username (unique)`, `displayName`, `bio`, `imageUrl`, `passwordHash`, `roles (Role[])`, `emailVerified (bool)`, `isProtectedOwner (bool)`, `createdAt`, `updatedAt`.
- `RefreshToken`: `id (uuid)`, `userId`, `familyId (uuid)`, `tokenHash (unique)`, `expiresAt`, `revokedAt`, `replacedById`, `createdAt`.
- `AuthActionToken`: `id (uuid)`, `userId`, `type (EMAIL_VERIFY | PASSWORD_RESET)`, `tokenHash (unique)`, `expiresAt`, `usedAt`, `createdAt`.
