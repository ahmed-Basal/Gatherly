import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Role } from '@prisma/client';
import { AuthenticatedUser } from '../../../common/decorators/auth.decorators';
import { RoleCacheService } from '../role-cache.service';

export interface JwtAccessPayload {
  sub: string;
  email: string;
  username: string;
  displayName: string;
  roles: Role[];
  type: 'access';
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private readonly roleCache: RoleCacheService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('app.jwt.accessSecret') || 'dev-access-secret',
    });
  }

  async validate(payload: JwtAccessPayload): Promise<AuthenticatedUser> {
    if (!payload?.sub || payload.type !== 'access') {
      throw new UnauthorizedException('Invalid access token');
    }

    // Always resolve current DB-backed RBAC roles via 2m Redis cache so role revocations take effect immediately
    const liveRoles = await this.roleCache.getRoles(payload.sub);
    if (!liveRoles.length) {
      throw new UnauthorizedException('Account no longer active');
    }

    return {
      userId: payload.sub,
      email: payload.email,
      username: payload.username,
      displayName: payload.displayName,
      roles: liveRoles,
    };
  }
}
