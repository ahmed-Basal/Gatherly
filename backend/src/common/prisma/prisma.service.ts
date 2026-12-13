import { Injectable, OnModuleDestroy, OnModuleInit, Logger } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('Connected to PostgreSQL via Prisma');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /**
   * Acquires the canonical transaction-scoped PostgreSQL advisory lock `activity:{activityId}`.
   * All seat-capacity, RSVP, waitlist, checkout, refund, and webhook mutations MUST serialize
   * through this single lock key inside an interactive `$transaction` to guarantee zero overbooking
   * and prevent cross-endpoint deadlocks.
   */
  async acquireActivityLock(tx: Prisma.TransactionClient, activityId: string): Promise<void> {
    const lockKey = `activity:${activityId}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
  }
}
