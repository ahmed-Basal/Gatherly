# Plan 001 — Identity, Native NestJS Auth & RBAC

## NestJS Module Design (`backend/src/modules/auth/`)
- `auth.module.ts`: Registers `JwtModule`, `PassportModule`, `JwtStrategy`, `AuthController`, `AccountController`, `AdminUsersController`, `AuthService`, `RoleCacheService`.
- `auth.service.ts`: Argon2id hashing, token pair issuance, refresh token rotation with family reuse detection, email verification, forgot/reset password, and atomic RBAC role mutation with `AuditService.record(tx, ...)`.
- `strategies/jwt.strategy.ts`: Validates Bearer JWTs and hydrates `{ userId, username, email, roles }`.
- `guards/jwt-auth.guard.ts` & `guards/roles.guard.ts`: Enforces `@Public()` and `@Roles(...)` with Redis-backed role resolution.
- `dto/`: `register.dto.ts`, `login.dto.ts`, `refresh.dto.ts`, `forgot-password.dto.ts`, `reset-password.dto.ts`, `verify-email.dto.ts`, `update-roles.dto.ts`, `auth-response.dto.ts`.
