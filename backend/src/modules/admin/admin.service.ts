import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { TicketOrderStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthenticatedUser } from '../../common/decorators/auth.decorators';
import { DOMAIN_EVENTS } from '../../common/constants/queues.constants';
import { AuditService } from '../audit/audit.service';
import { MailService, renderGatherlyEmail } from '../mail/mail.service';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly mailService: MailService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async getDashboard() {
    const now = new Date();
    const [
      totalUsers,
      totalActivities,
      upcomingActivities,
      cancelledActivities,
      paidOrdersAgg,
      refundedOrdersCount,
      waitlistCount,
      recentOrders,
      recentActivities,
      cityBreakdown,
      allActivitiesForTracks,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.activity.count(),
      this.prisma.activity.count({ where: { isCancelled: false, date: { gte: now } } }),
      this.prisma.activity.count({ where: { isCancelled: true } }),
      this.prisma.ticketOrder.aggregate({
        where: { status: TicketOrderStatus.Paid },
        _count: { _all: true },
        _sum: { amountCents: true },
      }),
      this.prisma.ticketOrder.count({ where: { status: TicketOrderStatus.Refunded } }),
      this.prisma.waitlistEntry.count(),
      this.prisma.ticketOrder.findMany({
        include: {
          activity: { select: { id: true, title: true, city: true } },
          user: { select: { username: true, displayName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      this.prisma.activity.findMany({
        include: {
          host: { select: { username: true, displayName: true } },
          _count: { select: { attendees: true, waitlistEntries: true, ticketOrders: true } },
        },
        orderBy: { date: 'asc' },
        take: 25,
      }),
      this.prisma.activity.groupBy({
        by: ['city'],
        _count: { _all: true },
      }),
      this.prisma.activity.findMany({
        select: {
          category: true,
          _count: { select: { attendees: true } },
          ticketOrders: {
            where: { status: TicketOrderStatus.Paid },
            select: { amountCents: true },
          },
        },
      }),
    ]);

    const trackMap = new Map<
      string,
      { track: string; eventsCount: number; attendeesCount: number; revenueCents: number }
    >();
    for (const act of allActivitiesForTracks) {
      const key = act.category;
      const entry = trackMap.get(key) ?? {
        track: key,
        eventsCount: 0,
        attendeesCount: 0,
        revenueCents: 0,
      };
      entry.eventsCount += 1;
      entry.attendeesCount += act._count.attendees;
      entry.revenueCents += act.ticketOrders.reduce((s, o) => s + o.amountCents, 0);
      trackMap.set(key, entry);
    }
    const trackAnalytics = Array.from(trackMap.values()).sort(
      (a, b) => b.attendeesCount - a.attendeesCount,
    );

    return {
      kpis: {
        totalUsers,
        totalActivities,
        upcomingActivities,
        cancelledActivities,
        ticketsSold: paidOrdersAgg._count._all,
        grossRevenueCents: paidOrdersAgg._sum.amountCents ?? 0,
        refundedOrdersCount,
        waitlistCount,
      },
      trackAnalytics,
      cities: cityBreakdown
        .map((c) => ({ city: c.city, count: c._count._all }))
        .sort((a, b) => b.count - a.count),
      recentOrders: recentOrders.map((o) => ({
        id: o.id,
        status: o.status,
        amountCents: o.amountCents,
        currency: o.currency,
        isSandbox: o.isSandbox,
        checkInCode: o.checkInCode,
        checkedInAt: o.checkedInAt?.toISOString() ?? null,
        createdAt: o.createdAt.toISOString(),
        activityId: o.activity.id,
        activityTitle: o.activity.title,
        buyerUsername: o.user.username,
        buyerDisplayName: o.user.displayName,
        buyerEmail: o.user.email,
      })),
      activities: recentActivities.map((a) => ({
        id: a.id,
        title: a.title,
        category: a.category,
        city: a.city,
        date: a.date.toISOString(),
        priceCents: a.priceCents,
        maxCapacity: a.maxCapacity,
        isCancelled: a.isCancelled,
        hostUsername: a.host.username,
        attendeeCount: a._count.attendees,
        waitlistCount: a._count.waitlistEntries,
      })),
    };
  }

  async toggleCancelActivity(activityId: string, actor: AuthenticatedUser, ipAddress?: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      await this.prisma.acquireActivityLock(tx, activityId);

      const activity = await tx.activity.findUnique({ where: { id: activityId } });
      if (!activity) throw new NotFoundException('Event not found');

      const nextCancelled = !activity.isCancelled;
      const updated = await tx.activity.update({
        where: { id: activityId },
        data: { isCancelled: nextCancelled, version: { increment: 1 } },
      });

      const attendees = await tx.activityAttendee.findMany({
        where: { activityId },
        select: { userId: true },
      });

      await this.auditService.record(
        {
          action: nextCancelled ? 'ActivityCancelledByAdmin' : 'ActivityReactivatedByAdmin',
          actorId: actor.userId,
          actorUsername: actor.username,
          entityType: 'Activity',
          entityId: activityId,
          details: { title: activity.title, isCancelled: nextCancelled },
          ipAddress,
        },
        tx,
      );

      return { updated, attendeeIds: attendees.map((a) => a.userId) };
    });

    this.eventEmitter.emit(DOMAIN_EVENTS.ACTIVITY_CANCELLED, {
      activityId,
      title: result.updated.title,
      isCancelled: result.updated.isCancelled,
      attendeeIds: result.attendeeIds,
    });

    return { id: result.updated.id, isCancelled: result.updated.isCancelled };
  }

  async deleteActivityAsAdmin(activityId: string, actor: AuthenticatedUser, ipAddress?: string) {
    await this.prisma.$transaction(async (tx) => {
      await this.prisma.acquireActivityLock(tx, activityId);

      const activity = await tx.activity.findUnique({ where: { id: activityId } });
      if (!activity) throw new NotFoundException('Event not found');

      await tx.activity.delete({ where: { id: activityId } });

      await this.auditService.record(
        {
          action: 'ActivityDeletedByAdmin',
          actorId: actor.userId,
          actorUsername: actor.username,
          entityType: 'Activity',
          entityId: activityId,
          details: { title: activity.title, city: activity.city },
          ipAddress,
        },
        tx,
      );
    });

    return { deleted: true, id: activityId };
  }

  async sendTestEmail(to: string, actor: AuthenticatedUser, ipAddress?: string) {
    const result = await this.mailService.sendDirectly({
      to,
      subject: 'Gatherly Admin Email Diagnostic Test',
      html: renderGatherlyEmail(
        'Email delivery verified',
        `<p>This test email was triggered from the Gatherly Admin Command Center by <strong>@${actor.username}</strong> at ${new Date().toUTCString()}.</p>`,
      ),
    });

    await this.auditService.record({
      action: 'AdminTestEmailSent',
      actorId: actor.userId,
      actorUsername: actor.username,
      entityType: 'Email',
      entityId: to,
      details: result,
      ipAddress,
    });

    return result;
  }
}
