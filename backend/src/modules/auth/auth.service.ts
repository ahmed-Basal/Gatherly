import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuthTokenType, Role, User } from '@prisma/client';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { DOMAIN_EVENTS } from '../../common/constants/queues.constants';
import { AuthenticatedUser } from '../../common/decorators/auth.decorators';
import { AuditService } from '../audit/audit.service';
import { MailService, escapeHtml, renderGatherlyEmail } from '../mail/mail.service';
import { RoleCacheService } from './role-cache.service';
import {
  AuthTokensResponseDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  UpdateUserRolesDto,
  UserAccountDto,
} from './dto/auth.dto';

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function parseDurationToSeconds(ttl: string, fallbackSeconds: number): number {
  const match = /^(\d+)([smhd])$/.exec(ttl.trim());
  if (!match) return fallbackSeconds;
  const amount = parseInt(match[1], 10);
  switch (match[2]) {
    case 's':
      return amount;
    case 'm':
      return amount * 60;
    case 'h':
      return amount * 3600;
    case 'd':
      return amount * 86400;
    default:
      return fallbackSeconds;
  }
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly roleCache: RoleCacheService,
    private readonly auditService: AuditService,
    private readonly mailService: MailService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  toAccountDto(user: User): UserAccountDto {
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      bio: user.bio,
      imageUrl: user.imageUrl,
      roles: user.roles,
      emailVerified: user.emailVerified,
      isProtectedOwner: user.isProtectedOwner,
      createdAt: user.createdAt.toISOString(),
    };
  }

  async register(dto: RegisterDto, ipAddress?: string, userAgent?: string): Promise<AuthTokensResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim().toLowerCase();

    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
      select: { email: true, username: true },
    });

    if (existing) {
      if (existing.email === email) {
        throw new ConflictException('An account with this email already exists');
      }
      throw new ConflictException('This username is already taken');
    }

    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });

    const user = await this.prisma.user.create({
      data: {
        email,
        username,
        displayName: dto.displayName.trim(),
        passwordHash,
        roles: [Role.User],
        emailVerified: false,
      },
    });

    // Issue email verification token and queue verification email
    const rawVerifyToken = crypto.randomBytes(32).toString('base64url');
    await this.prisma.authActionToken.create({
      data: {
        userId: user.id,
        type: AuthTokenType.EMAIL_VERIFY,
        tokenHash: sha256(rawVerifyToken),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    const clientUrl = this.config.get<string>('app.clientAppUrl') || 'http://localhost:3000';
    const verifyUrl = `${clientUrl}/verify-email?token=${encodeURIComponent(rawVerifyToken)}`;

    await this.mailService.enqueueEmail({
      to: user.email,
      subject: 'Welcome to Gatherly — Verify your email',
      html: renderGatherlyEmail(
        'Verify your Gatherly account',
        `<p>Hi <strong>${escapeHtml(user.displayName)}</strong>,</p><p>Welcome to Gatherly! Confirm your email address to unlock instant event alerts and ticket receipts.</p>`,
        { label: 'Verify Email Address', url: verifyUrl },
      ),
    });

    return this.issueTokenPair(user, undefined, ipAddress, userAgent);
  }

  async login(dto: LoginDto, ipAddress?: string, userAgent?: string): Promise<AuthTokensResponseDto> {
    const identifier = dto.identifier.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ email: identifier }, { username: identifier }] },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.issueTokenPair(user, undefined, ipAddress, userAgent);
  }

  async refresh(
    rawRefreshToken: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AuthTokensResponseDto> {
    const tokenHash = sha256(rawRefreshToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!existing) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Reuse detection: if an already-revoked refresh token is presented, revoke the entire family!
    if (existing.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token reuse detected; session revoked');
    }

    if (existing.expiresAt < new Date()) {
      await this.prisma.refreshToken.update({
        where: { id: existing.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token expired');
    }

    return this.issueTokenPair(existing.user, existing, ipAddress, userAgent);
  }

  async logout(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) return;
    const tokenHash = sha256(rawRefreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async verifyEmail(rawToken: string): Promise<{ verified: boolean }> {
    const tokenHash = sha256(rawToken);
    const record = await this.prisma.authActionToken.findUnique({
      where: { tokenHash },
    });

    if (
      !record ||
      record.type !== AuthTokenType.EMAIL_VERIFY ||
      record.usedAt ||
      record.expiresAt < new Date()
    ) {
      throw new BadRequestException('Invalid or expired verification link');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.authActionToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });
      await tx.user.update({
        where: { id: record.userId },
        data: { emailVerified: true },
      });
    });

    return { verified: true };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ sent: boolean }> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Always return generic success to avoid email enumeration
    if (!user) return { sent: true };

    const rawToken = crypto.randomBytes(32).toString('base64url');
    await this.prisma.authActionToken.create({
      data: {
        userId: user.id,
        type: AuthTokenType.PASSWORD_RESET,
        tokenHash: sha256(rawToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const clientUrl = this.config.get<string>('app.clientAppUrl') || 'http://localhost:3000';
    const resetUrl = `${clientUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

    await this.mailService.enqueueEmail({
      to: user.email,
      subject: 'Reset your Gatherly password',
      html: renderGatherlyEmail(
        'Reset your password',
        `<p>Hi <strong>${escapeHtml(user.displayName)}</strong>,</p><p>We received a request to reset your Gatherly password. This link expires in 1 hour.</p>`,
        { label: 'Choose a New Password', url: resetUrl },
      ),
    });

    return { sent: true };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ reset: boolean }> {
    const tokenHash = sha256(dto.token);
    const record = await this.prisma.authActionToken.findUnique({ where: { tokenHash } });

    if (
      !record ||
      record.type !== AuthTokenType.PASSWORD_RESET ||
      record.usedAt ||
      record.expiresAt < new Date()
    ) {
      throw new BadRequestException('Invalid or expired password reset token');
    }

    const passwordHash = await argon2.hash(dto.newPassword, { type: argon2.argon2id });

    await this.prisma.$transaction(async (tx) => {
      await tx.authActionToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });
      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      });
      // Revoke all active sessions on password reset
      await tx.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    return { reset: true };
  }

  async getCurrentAccount(userId: string): Promise<UserAccountDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User account not found');
    return this.toAccountDto(user);
  }

  async listUsersWithRoles(search?: string) {
    const users = await this.prisma.user.findMany({
      where: search
        ? {
            OR: [
              { username: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { displayName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'asc' },
    });

    return users.map((u) => this.toAccountDto(u));
  }

  async updateUserRoles(
    targetUsername: string,
    dto: UpdateUserRolesDto,
    actor: AuthenticatedUser,
    ipAddress?: string,
  ): Promise<UserAccountDto> {
    const target = await this.prisma.user.findUnique({
      where: { username: targetUsername.toLowerCase() },
    });

    if (!target) {
      throw new NotFoundException(`User '${targetUsername}' not found`);
    }

    const normalizedRoles = Array.from(new Set([...dto.roles, Role.User]));

    // Protect owner account from losing Admin role
    if (target.isProtectedOwner && !normalizedRoles.includes(Role.Admin)) {
      throw new ForbiddenException('Protected platform owner account cannot lose the Admin role');
    }

    // Prevent acting admin from demoting themselves
    if (target.id === actor.userId && !normalizedRoles.includes(Role.Admin)) {
      throw new ForbiddenException('You cannot remove your own Admin role');
    }

    const previousRoles = target.roles;

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: target.id },
        data: { roles: normalizedRoles },
      });

      await this.auditService.record(
        {
          action: 'UserRolesUpdated',
          actorId: actor.userId,
          actorUsername: actor.username,
          entityType: 'User',
          entityId: target.id,
          details: {
            targetUsername: target.username,
            previousRoles,
            newRoles: normalizedRoles,
          },
          ipAddress,
        },
        tx,
      );

      return user;
    });

    await this.roleCache.invalidate(target.id);
    this.eventEmitter.emit(DOMAIN_EVENTS.ROLES_UPDATED, {
      userId: target.id,
      roles: normalizedRoles,
      updatedBy: actor.username,
    });

    return this.toAccountDto(updated);
  }

  private async issueTokenPair(
    user: User,
    previousToken?: { id: string; familyId: string },
    ipAddress?: string,
    userAgent?: string,
  ): Promise<AuthTokensResponseDto> {
    const accessSecret = this.config.get<string>('app.jwt.accessSecret') || 'dev-access-secret';
    const accessTtl = this.config.get<string>('app.jwt.accessTtl') || '15m';
    const refreshTtl = this.config.get<string>('app.jwt.refreshTtl') || '7d';

    const accessSeconds = parseDurationToSeconds(accessTtl, 900);
    const refreshSeconds = parseDurationToSeconds(refreshTtl, 7 * 86400);

    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        roles: user.roles,
        type: 'access',
      },
      { secret: accessSecret, expiresIn: accessSeconds },
    );

    const rawRefreshToken = crypto.randomBytes(48).toString('base64url');
    const familyId = previousToken?.familyId || crypto.randomUUID();

    await this.prisma.$transaction(async (tx) => {
      const created = await tx.refreshToken.create({
        data: {
          userId: user.id,
          familyId,
          tokenHash: sha256(rawRefreshToken),
          expiresAt: new Date(Date.now() + refreshSeconds * 1000),
          ipAddress: ipAddress ?? null,
          userAgent: userAgent?.slice(0, 255) ?? null,
        },
      });

      if (previousToken) {
        await tx.refreshToken.update({
          where: { id: previousToken.id },
          data: { revokedAt: new Date(), replacedById: created.id },
        });
      }
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      expiresInSeconds: accessSeconds,
      user: this.toAccountDto(user),
    };
  }
}
