# Tasks 001 — Identity, Native NestJS Auth & RBAC
- [x] Define `User`, `RefreshToken`, `AuthActionToken`, and `Role` enum in `prisma/schema.prisma`.
- [x] Implement `AuthService`, `RoleCacheService`, `JwtStrategy`, `JwtAuthGuard`, `RolesGuard`.
- [x] Expose `/api/auth/*`, `/api/account`, and `/api/admin/users/*` with Swagger DTOs.
- [x] Seed 4 global demo accounts (`admin@gatherly.dev`, `organizer@gatherly.dev`, `moderator@gatherly.dev`, `user@gatherly.dev`).
- [x] Add Jest unit tests for token rotation, reuse detection, and protected owner RBAC guards.
