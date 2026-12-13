import { Injectable, Logger } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RedisService } from '../../common/redis/redis.service';

const ROLE_CACHE_TTL_SECONDS = 120;

@Injectable()
export class RoleCacheService {
  private readonly logger = new Logger(RoleCacheService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private cacheKey(userId: string): string {
    return `role_cache:${userId}`;
  }

  async getRoles(userId: string): Promise<Role[]> {
    try {
      const cached = await this.redis.client.get(this.cacheKey(userId));
      if (cached) {
        return JSON.parse(cached) as Role[];
      }
    } catch (err) {
      this.logger.warn(`Role cache read failed for ${userId}: ${(err as Error).message}`);
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { roles: true },
    });
    const roles = user?.roles ?? [];

    try {
      await this.redis.client.set(
        this.cacheKey(userId),
        JSON.stringify(roles),
        'EX',
        ROLE_CACHE_TTL_SECONDS,
      );
    } catch (err) {
      this.logger.warn(`Role cache write failed for ${userId}: ${(err as Error).message}`);
    }

    return roles;
  }

  async invalidate(userId: string): Promise<void> {
    try {
      await this.redis.client.del(this.cacheKey(userId));
    } catch (err) {
      this.logger.warn(`Role cache invalidation failed for ${userId}: ${(err as Error).message}`);
    }
  }
}
