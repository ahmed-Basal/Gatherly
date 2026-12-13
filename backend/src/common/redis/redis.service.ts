import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import * as crypto from 'crypto';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  public readonly client: Redis;
  public readonly subscriber: Redis;

  constructor(private readonly configService: ConfigService) {
    const redisUrl =
      this.configService.get<string>('app.redisUrl') ||
      process.env.REDIS_URL ||
      'redis://:gatherly_redis_password@localhost:6380';

    const commonOpts = {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: true,
    };

    this.client = new Redis(redisUrl, commonOpts);
    this.subscriber = new Redis(redisUrl, commonOpts);

    this.client.on('error', (err) => this.logger.warn(`Redis client error: ${err.message}`));
    this.subscriber.on('error', (err) => this.logger.warn(`Redis subscriber error: ${err.message}`));
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled([this.client.quit(), this.subscriber.quit()]);
  }

  async ping(): Promise<boolean> {
    try {
      const pong = await this.client.ping();
      return pong === 'PONG';
    } catch {
      return false;
    }
  }

  /**
   * Mints a 30-second single-use opaque ticket stored in Redis for real-time endpoints
   * (Socket.IO /comments and SSE /api/notifications/stream) so raw JWTs never enter query strings.
   */
  async issueRealtimeTicket(
    scope: 'comments' | 'notifications',
    payload: Record<string, unknown>,
    ttlSeconds = 30,
  ): Promise<string> {
    const ticket = crypto.randomBytes(24).toString('base64url');
    const key = `rt_ticket:${scope}:${ticket}`;
    await this.client.set(key, JSON.stringify(payload), 'EX', ttlSeconds);
    return ticket;
  }

  /**
   * Atomically redeems and deletes a single-use real-time ticket using a Lua script
   * (atomic on every Redis version from 3.x through 7.x, equivalent to GETDEL).
   */
  async redeemRealtimeTicket<T>(
    scope: 'comments' | 'notifications',
    ticket: string,
  ): Promise<T | null> {
    if (!ticket || ticket.length > 128) return null;
    const key = `rt_ticket:${scope}:${ticket}`;
    const lua = `local v = redis.call('GET', KEYS[1]); if v then redis.call('DEL', KEYS[1]); end; return v;`;
    const raw = (await this.client.eval(lua, 1, key)) as string | null;
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
}
