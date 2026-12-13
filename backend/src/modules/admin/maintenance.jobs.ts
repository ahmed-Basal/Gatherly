import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectQueue, OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Job, Queue } from 'bullmq';
import { NotificationType, TicketOrderStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { MAINTENANCE_JOBS, QUEUES } from '../../common/constants/queues.constants';
import { MailService, escapeHtml, renderGatherlyEmail } from '../mail/mail.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class MaintenanceScheduler {
  private readonly logger = new Logger(MaintenanceScheduler.name);

  constructor(
    @InjectQueue(QUEUES.MAINTENANCE) private readonly queue: Queue,
  ) {}

  @Cron('*/15 * * * *')
  async scheduleExpireStaleOrders(): Promise<void> {
    await this.safeEnqueue(MAINTENANCE_JOBS.EXPIRE_STALE_ORDERS);
  }

  @Cron('0 * * * *')
  async scheduleUpcomingReminders(): Promise<void> {
    await this.safeEnqueue(MAINTENANCE_JOBS.SEND_UPCOMING_REMINDERS);
  }

  @Cron('0 */6 * * *')
  async scheduleCleanupPaymentRecords(): Promise<void> {
    await this.safeEnqueue(MAINTENANCE_JOBS.CLEANUP_PAYMENT_RECORDS);
  }

  @Cron('0 4 * * *')
  async scheduleCleanupOldNotifications(): Promise<void> {
    await this.safeEnqueue(MAINTENANCE_JOBS.CLEANUP_OLD_NOTIFICATIONS);
  }

  private async safeEnqueue(jobName: string): Promise<void> {
    try {
      await this.queue.add(
        jobName,
        { triggeredAt: new Date().toISOString() },
        { removeOnComplete: 50, removeOnFail: 50, jobId: `${jobName}:${Math.floor(Date.now() / 60000)}` },
      );
    } catch (err) {
      this.logger.warn(`Failed to enqueue maintenance job ${jobName}: ${(err as Error).message}`);
    }
  }
}

@Processor(QUEUES.MAINTENANCE)
export class MaintenanceProcessor extends WorkerHost {
  private readonly logger = new Logger(MaintenanceProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly notificationsService: NotificationsService,
  ) {
    super();
  }

  @OnWorkerEvent('error')
  onError(err: Error): void {
    this.logger.warn(`Maintenance worker error: ${err.message}`);
  }

  async process(job: Job): Promise<Record<string, number>> {
    switch (job.name) {
      case MAINTENANCE_JOBS.EXPIRE_STALE_ORDERS:
        return this.expireStalePendingOrders();
      case MAINTENANCE_JOBS.SEND_UPCOMING_REMINDERS:
        return this.sendUpcomingReminders();
      case MAINTENANCE_JOBS.CLEANUP_PAYMENT_RECORDS:
        return this.cleanupPaymentRecords();
      case MAINTENANCE_JOBS.CLEANUP_OLD_NOTIFICATIONS:
        return this.cleanupOldNotifications();
      default:
        return { skipped: 1 };
    }
  }

  /**
   * Expires pending ticket orders older than 35 minutes (releasing seats held past 30m checkout window).
   */
  async expireStalePendingOrders(): Promise<{ expiredCount: number }> {
    const cutoff = new Date(Date.now() - 35 * 60 * 1000);
    const result = await this.prisma.ticketOrder.updateMany({
      where: {
        status: TicketOrderStatus.Pending,
        createdAt: { lt: cutoff },
      },
      data: {
        status: TicketOrderStatus.Expired,
        version: { increment: 1 },
      },
    });
    if (result.count > 0) {
      this.logger.log(`Expired ${result.count} stale pending ticket orders`);
    }
    return { expiredCount: result.count };
  }

  /**
   * Atomically claims upcoming events starting within 24h (`reminderSentAt IS NULL`) and notifies attendees.
   */
  async sendUpcomingReminders(): Promise<{ activitiesReminded: number; recipientsNotified: number }> {
    const now = new Date();
    const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const candidates = await this.prisma.activity.findMany({
      where: {
        isCancelled: false,
        reminderSentAt: null,
        date: { gte: now, lte: in24Hours },
      },
      select: { id: true, title: true, date: true, venue: true, city: true },
      take: 50,
    });

    let activitiesReminded = 0;
    let recipientsNotified = 0;

    for (const act of candidates) {
      const claimed = await this.prisma.activity.updateMany({
        where: { id: act.id, reminderSentAt: null },
        data: { reminderSentAt: now },
      });
      if (claimed.count === 0) continue;

      activitiesReminded += 1;
      const attendees = await this.prisma.activityAttendee.findMany({
        where: { activityId: act.id },
        include: { user: { select: { id: true, email: true, displayName: true } } },
      });

      for (const att of attendees) {
        recipientsNotified += 1;
        await this.notificationsService.createAndDispatch({
          userId: att.user.id,
          type: NotificationType.ActivityReminder,
          title: `Reminder: ${act.title} starts soon`,
          message: `Starts within 24 hours at ${act.venue}, ${act.city}.`,
          link: `/activities/${act.id}`,
        });

        await this.mailService.enqueueEmail({
          to: att.user.email,
          subject: `Reminder: ${act.title} starts within 24 hours`,
          html: renderGatherlyEmail(
            'Your event starts soon!',
            `<p>Hi <strong>${escapeHtml(att.user.displayName)}</strong>,</p>
             <p>Just a quick reminder that <strong>${escapeHtml(act.title)}</strong> takes place at <strong>${escapeHtml(act.venue)}, ${escapeHtml(act.city)}</strong> on ${act.date.toUTCString()}.</p>`,
          ),
        });
      }
    }

    return { activitiesReminded, recipientsNotified };
  }

  async cleanupPaymentRecords(): Promise<{ idempotencyDeleted: number; webhooksDeleted: number }> {
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const [idem, hooks] = await Promise.all([
      this.prisma.idempotencyRecord.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
      this.prisma.processedWebhookEvent.deleteMany({
        where: { processedAt: { lt: ninetyDaysAgo } },
      }),
    ]);
    return { idempotencyDeleted: idem.count, webhooksDeleted: hooks.count };
  }

  async cleanupOldNotifications(): Promise<{ deletedCount: number }> {
    const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
    const result = await this.prisma.notification.deleteMany({
      where: { isRead: true, createdAt: { lt: sixtyDaysAgo } },
    });
    return { deletedCount: result.count };
  }
}
