import { Injectable, Logger, MessageEvent } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationType } from '@prisma/client';
import { Observable, Subject, merge, interval, map } from 'rxjs';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { MetricsService } from '../../common/metrics/metrics.service';
import { DOMAIN_EVENTS } from '../../common/constants/queues.constants';
import { MailService, escapeHtml, renderGatherlyEmail } from '../mail/mail.service';

export interface NotificationPayload {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly metrics: MetricsService,
    private readonly mailService: MailService,
    private readonly config: ConfigService,
  ) {}

  async createAndDispatch(input: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    link?: string;
  }): Promise<NotificationPayload> {
    const record = await this.prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        link: input.link ?? null,
      },
    });

    const dto: NotificationPayload = {
      id: record.id,
      type: record.type,
      title: record.title,
      message: record.message,
      link: record.link,
      isRead: record.isRead,
      createdAt: record.createdAt.toISOString(),
    };

    this.metrics.notificationsSentTotal.inc({ type: record.type });

    try {
      await this.redis.client.publish(
        `notifications:${input.userId}`,
        JSON.stringify(dto),
      );
    } catch (err) {
      this.logger.warn(`Failed to publish SSE notification: ${(err as Error).message}`);
    }

    return dto;
  }

  async listForUser(userId: string, unreadOnly = false) {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId, ...(unreadOnly ? { isRead: false } : {}) },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return {
      items: items.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        link: n.link,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      })),
      unreadCount,
    };
  }

  async markRead(userId: string, id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
    return { read: true };
  }

  async markAllRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return { updatedCount: result.count };
  }

  async issueSseTicket(userId: string) {
    const ticket = await this.redis.issueRealtimeTicket('notifications', { userId }, 30);
    return { ticket, expiresInSeconds: 30 };
  }

  async createUserStream(ticket: string): Promise<Observable<MessageEvent> | null> {
    const redeemed = await this.redis.redeemRealtimeTicket<{ userId: string }>(
      'notifications',
      ticket,
    );
    if (!redeemed?.userId) return null;

    const channel = `notifications:${redeemed.userId}`;
    const subject = new Subject<MessageEvent>();
    const sub = this.redis.client.duplicate();

    sub.on('message', (ch, raw) => {
      if (ch !== channel) return;
      try {
        subject.next({ type: 'notification', data: JSON.parse(raw) });
      } catch {
        // ignore malformed message
      }
    });

    await sub.subscribe(channel);

    const stream$ = new Observable<MessageEvent>((observer) => {
      observer.next({ type: 'connected', data: { connected: true } });
      const subEvents = subject.subscribe(observer);
      const heartbeat = interval(25000)
        .pipe(map(() => ({ type: 'heartbeat', data: { ts: Date.now() } }) as MessageEvent))
        .subscribe(observer);

      return () => {
        subEvents.unsubscribe();
        heartbeat.unsubscribe();
        void sub.unsubscribe(channel).finally(() => sub.quit());
      };
    });

    return merge(stream$);
  }

  // ── Domain Event Listeners (Decoupled NestJS EventEmitter2) ────────────────
  @OnEvent(DOMAIN_EVENTS.WAITLIST_PROMOTED)
  async handleWaitlistPromoted(payload: {
    userId: string;
    email: string;
    displayName: string;
    activityId: string;
    activityTitle: string;
    isPaid: boolean;
  }) {
    const clientUrl = this.config.get<string>('app.clientAppUrl') || 'http://localhost:3000';
    const message = payload.isPaid
      ? `A paid seat just opened up for "${payload.activityTitle}". Complete checkout now to claim your spot.`
      : `Great news! You have been promoted from the waitlist to a confirmed seat for "${payload.activityTitle}".`;

    await this.createAndDispatch({
      userId: payload.userId,
      type: NotificationType.WaitlistPromoted,
      title: 'Waitlist Spot Opened!',
      message,
      link: `/activities/${payload.activityId}`,
    });

    await this.mailService.enqueueEmail({
      to: payload.email,
      subject: `You're off the waitlist: ${payload.activityTitle}`,
      html: renderGatherlyEmail(
        'Waitlist Spot Confirmed!',
        `<p>Hi <strong>${escapeHtml(payload.displayName)}</strong>,</p><p>${escapeHtml(message)}</p>`,
        { label: 'View Event', url: `${clientUrl}/activities/${payload.activityId}` },
      ),
    });
  }

  @OnEvent(DOMAIN_EVENTS.TICKET_CONFIRMED)
  async handleTicketConfirmed(payload: {
    userId: string;
    activityId: string;
    activityTitle: string;
    checkInCode: string;
  }) {
    await this.createAndDispatch({
      userId: payload.userId,
      type: NotificationType.TicketConfirmed,
      title: 'Ticket Confirmed',
      message: `Your ticket (${payload.checkInCode}) for "${payload.activityTitle}" is ready.`,
      link: '/tickets',
    });
  }

  @OnEvent(DOMAIN_EVENTS.TICKET_REFUNDED)
  async handleTicketRefunded(payload: {
    userId: string;
    activityId: string;
    activityTitle: string;
  }) {
    await this.createAndDispatch({
      userId: payload.userId,
      type: NotificationType.TicketRefunded,
      title: 'Order Refunded',
      message: `Your ticket order for "${payload.activityTitle}" has been refunded.`,
      link: '/tickets',
    });
  }

  @OnEvent(DOMAIN_EVENTS.ACTIVITY_UPDATED)
  async handleActivityUpdated(payload: {
    activityId: string;
    title: string;
    attendeeIds: string[];
  }) {
    await Promise.allSettled(
      payload.attendeeIds.map((userId) =>
        this.createAndDispatch({
          userId,
          type: NotificationType.ActivityUpdated,
          title: 'Event Details Updated',
          message: `The organizer updated details for "${payload.title}".`,
          link: `/activities/${payload.activityId}`,
        }),
      ),
    );
  }

  @OnEvent(DOMAIN_EVENTS.ACTIVITY_CANCELLED)
  async handleActivityCancelled(payload: {
    activityId: string;
    title: string;
    isCancelled: boolean;
    attendeeIds: string[];
  }) {
    const title = payload.isCancelled ? 'Event Cancelled' : 'Event Reactivated';
    const message = payload.isCancelled
      ? `"${payload.title}" has been cancelled.`
      : `"${payload.title}" has been reactivated and is back on schedule!`;

    await Promise.allSettled(
      payload.attendeeIds.map((userId) =>
        this.createAndDispatch({
          userId,
          type: NotificationType.ActivityCancelled,
          title,
          message,
          link: `/activities/${payload.activityId}`,
        }),
      ),
    );
  }

  @OnEvent(DOMAIN_EVENTS.USER_FOLLOWED)
  async handleUserFollowed(payload: {
    targetUserId: string;
    observerUsername: string;
    observerDisplayName: string;
  }) {
    await this.createAndDispatch({
      userId: payload.targetUserId,
      type: NotificationType.NewFollower,
      title: 'New Follower',
      message: `${payload.observerDisplayName} (@${payload.observerUsername}) started following you.`,
      link: `/profiles/${payload.observerUsername}`,
    });
  }

  @OnEvent(DOMAIN_EVENTS.ROLES_UPDATED)
  async handleRolesUpdated(payload: { userId: string; roles: string[]; updatedBy: string }) {
    await this.createAndDispatch({
      userId: payload.userId,
      type: NotificationType.RoleUpdated,
      title: 'Account Roles Updated',
      message: `Your roles were updated to [${payload.roles.join(', ')}] by @${payload.updatedBy}.`,
      link: '/activities',
    });
  }
}
