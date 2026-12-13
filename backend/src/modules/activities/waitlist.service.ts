import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma, TicketOrderStatus } from '@prisma/client';
import { DOMAIN_EVENTS } from '../../common/constants/queues.constants';
import { MetricsService } from '../../common/metrics/metrics.service';

export interface PromotedWaitlistCandidate {
  userId: string;
  email: string;
  displayName: string;
  activityId: string;
  activityTitle: string;
  isPaid: boolean;
}

@Injectable()
export class WaitlistService {
  constructor(
    private readonly eventEmitter: EventEmitter2,
    private readonly metrics: MetricsService,
  ) {}

  /**
   * Must ONLY be called inside a Prisma interactive transaction that already holds
   * `pg_advisory_xact_lock('activity:' || activityId)`.
   * Promotes the earliest FIFO waitlisted user if a confirmed seat is now free.
   */
  async promoteNextInLine(
    tx: Prisma.TransactionClient,
    activityId: string,
  ): Promise<PromotedWaitlistCandidate | null> {
    const activity = await tx.activity.findUnique({
      where: { id: activityId },
      select: {
        id: true,
        title: true,
        maxCapacity: true,
        priceCents: true,
        isCancelled: true,
      },
    });

    if (!activity || activity.isCancelled) return null;

    const now = new Date();
    const [confirmedCount, activePendingCount] = await Promise.all([
      tx.activityAttendee.count({ where: { activityId } }),
      tx.ticketOrder.count({
        where: {
          activityId,
          status: TicketOrderStatus.Pending,
          expiresAt: { gt: now },
        },
      }),
    ]);

    if (confirmedCount + activePendingCount >= activity.maxCapacity) {
      return null;
    }

    const nextEntry = await tx.waitlistEntry.findFirst({
      where: { activityId },
      orderBy: { joinedAt: 'asc' },
      include: {
        user: { select: { id: true, email: true, displayName: true } },
      },
    });

    if (!nextEntry) return null;

    await tx.waitlistEntry.delete({ where: { id: nextEntry.id } });

    // For free events, promote straight to confirmed attendee.
    // For paid events, notify them that a seat opened so they can complete checkout.
    if (activity.priceCents === 0) {
      await tx.activityAttendee.upsert({
        where: { activityId_userId: { activityId, userId: nextEntry.userId } },
        update: {},
        create: { activityId, userId: nextEntry.userId, isHost: false },
      });
    }

    return {
      userId: nextEntry.user.id,
      email: nextEntry.user.email,
      displayName: nextEntry.user.displayName,
      activityId: activity.id,
      activityTitle: activity.title,
      isPaid: activity.priceCents > 0,
    };
  }

  /**
   * Emits post-commit waitlist promotion side effects (email + SSE alert + metric).
   */
  dispatchPromotionSideEffects(promoted: PromotedWaitlistCandidate | null): void {
    if (!promoted) return;
    this.metrics.waitlistPromotionsTotal.inc();
    this.eventEmitter.emit(DOMAIN_EVENTS.WAITLIST_PROMOTED, promoted);
  }
}
