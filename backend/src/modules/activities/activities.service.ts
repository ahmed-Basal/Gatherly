import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma, Role, TicketOrderStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { MetricsService } from '../../common/metrics/metrics.service';
import { AuthenticatedUser } from '../../common/decorators/auth.decorators';
import { DOMAIN_EVENTS } from '../../common/constants/queues.constants';
import { createActivitySlug } from '../../common/utils/slug.util';
import { PhotoStorageService } from '../profiles/photo-storage.service';
import { WaitlistService } from './waitlist.service';
import {
  ActivityListQueryDto,
  CreateActivityDto,
  UpdateActivityDto,
} from './dto/activities.dto';

const ACTIVITY_INCLUDE = {
  host: {
    select: {
      id: true,
      username: true,
      displayName: true,
      imageUrl: true,
      bio: true,
    },
  },
  attendees: {
    include: {
      user: {
        select: {
          id: true,
          username: true,
          displayName: true,
          imageUrl: true,
          bio: true,
        },
      },
    },
    orderBy: { joinedAt: 'asc' as const },
  },
  waitlistEntries: {
    orderBy: { joinedAt: 'asc' as const },
    select: { userId: true, joinedAt: true },
  },
};

type ActivityWithRelations = Prisma.ActivityGetPayload<{ include: typeof ACTIVITY_INCLUDE }>;

@Injectable()
export class ActivitiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly waitlistService: WaitlistService,
    private readonly photoStorage: PhotoStorageService,
    private readonly metrics: MetricsService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private mapActivity(
    activity: ActivityWithRelations,
    currentUserId?: string,
    activePendingOrders = 0,
  ) {
    const attendeeCount = activity.attendees.length;
    const isGoing = currentUserId
      ? activity.attendees.some((a) => a.userId === currentUserId)
      : false;
    const isHost = currentUserId ? activity.hostId === currentUserId : false;
    const waitlistIndex = currentUserId
      ? activity.waitlistEntries.findIndex((w) => w.userId === currentUserId)
      : -1;
    const remainingSeats = Math.max(0, activity.maxCapacity - attendeeCount - activePendingOrders);

    return {
      id: activity.id,
      slug: activity.slug,
      title: activity.title,
      description: activity.description,
      category: activity.category,
      date: activity.date.toISOString(),
      city: activity.city,
      venue: activity.venue,
      latitude: activity.latitude,
      longitude: activity.longitude,
      maxCapacity: activity.maxCapacity,
      priceCents: activity.priceCents,
      currency: activity.currency,
      coverImageUrl: activity.coverImageUrl,
      isCancelled: activity.isCancelled,
      version: activity.version,
      hostId: activity.hostId,
      hostUsername: activity.host.username,
      hostDisplayName: activity.host.displayName,
      hostImageUrl: activity.host.imageUrl,
      attendeeCount,
      waitlistCount: activity.waitlistEntries.length,
      activePendingOrders,
      remainingSeats,
      isSoldOut: remainingSeats === 0,
      isGoing,
      isHost,
      isWaitlisted: waitlistIndex >= 0,
      waitlistPosition: waitlistIndex >= 0 ? waitlistIndex + 1 : null,
      attendees: activity.attendees.map((a) => ({
        userId: a.user.id,
        username: a.user.username,
        displayName: a.user.displayName,
        imageUrl: a.user.imageUrl,
        bio: a.user.bio,
        isHost: a.isHost,
        joinedAt: a.joinedAt.toISOString(),
      })),
    };
  }

  async getHomePageData(currentUserId?: string) {
    const now = new Date();
    const [featured, totalEvents, totalMembers, totalTicketsSold, categoriesRaw, citiesRaw] =
      await Promise.all([
        this.prisma.activity.findMany({
          where: { isCancelled: false, date: { gte: now } },
          include: ACTIVITY_INCLUDE,
          orderBy: { date: 'asc' },
          take: 6,
        }),
        this.prisma.activity.count({ where: { isCancelled: false } }),
        this.prisma.user.count(),
        this.prisma.ticketOrder.count({ where: { status: TicketOrderStatus.Paid } }),
        this.prisma.activity.groupBy({
          by: ['category'],
          where: { isCancelled: false },
          _count: { _all: true },
        }),
        this.prisma.activity.groupBy({
          by: ['city'],
          where: { isCancelled: false },
          _count: { _all: true },
        }),
      ]);

    const pendingCounts = await this.getPendingCountsMap(featured.map((a) => a.id));

    return {
      stats: {
        totalEvents,
        totalMembers,
        totalTicketsSold,
        totalCities: citiesRaw.length,
      },
      featuredActivities: featured.map((a) =>
        this.mapActivity(a, currentUserId, pendingCounts.get(a.id) ?? 0),
      ),
      categories: categoriesRaw
        .map((c) => ({ name: c.category, count: c._count._all }))
        .sort((a, b) => b.count - a.count),
      cities: citiesRaw
        .map((c) => ({ name: c.city, count: c._count._all }))
        .sort((a, b) => b.count - a.count),
    };
  }

  async list(query: ActivityListQueryDto, currentUserId?: string) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(50, Math.max(1, query.pageSize ?? 12));

    const where: Prisma.ActivityWhereInput = {};

    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { city: { contains: q, mode: 'insensitive' } },
        { venue: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (query.category && query.category !== 'all') {
      where.category = { equals: query.category, mode: 'insensitive' };
    }

    if (query.city && query.city !== 'all') {
      where.city = { equals: query.city, mode: 'insensitive' };
    }

    if (query.pricing === 'free') {
      where.priceCents = 0;
    } else if (query.pricing === 'paid') {
      where.priceCents = { gt: 0 };
    }

    if (query.startDate) {
      where.date = { gte: new Date(query.startDate) };
    }

    if (query.filter === 'isGoing' && currentUserId) {
      where.attendees = { some: { userId: currentUserId } };
    } else if (query.filter === 'isHost' && currentUserId) {
      where.hostId = currentUserId;
    }

    const orderBy: Prisma.ActivityOrderByWithRelationInput =
      query.sortBy === 'price_asc'
        ? { priceCents: 'asc' }
        : query.sortBy === 'newest'
          ? { createdAt: 'desc' }
          : query.sortBy === 'trending'
            ? { attendees: { _count: 'desc' } }
            : { date: 'asc' };

    const [items, totalCount] = await Promise.all([
      this.prisma.activity.findMany({
        where,
        include: ACTIVITY_INCLUDE,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.activity.count({ where }),
    ]);

    const pendingCounts = await this.getPendingCountsMap(items.map((a) => a.id));

    return {
      items: items.map((a) => this.mapActivity(a, currentUserId, pendingCounts.get(a.id) ?? 0)),
      page,
      pageSize,
      totalCount,
      totalPages: Math.ceil(totalCount / pageSize),
    };
  }

  async getDetails(idOrSlug: string, currentUserId?: string) {
    const activity = await this.prisma.activity.findFirst({
      where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
      include: ACTIVITY_INCLUDE,
    });
    if (!activity) throw new NotFoundException('Event not found');

    const pendingCount = await this.prisma.ticketOrder.count({
      where: {
        activityId: activity.id,
        status: TicketOrderStatus.Pending,
        expiresAt: { gt: new Date() },
      },
    });

    return this.mapActivity(activity, currentUserId, pendingCount);
  }

  async create(dto: CreateActivityDto, user: AuthenticatedUser) {
    const slug = createActivitySlug(dto.title);

    const created = await this.prisma.$transaction(async (tx) => {
      const activity = await tx.activity.create({
        data: {
          slug,
          title: dto.title.trim(),
          description: dto.description.trim(),
          category: dto.category.trim(),
          date: new Date(dto.date),
          city: dto.city.trim(),
          venue: dto.venue.trim(),
          latitude: dto.latitude,
          longitude: dto.longitude,
          maxCapacity: dto.maxCapacity,
          priceCents: dto.priceCents,
          currency: (dto.currency || 'USD').toUpperCase(),
          coverImageUrl: dto.coverImageUrl || null,
          hostId: user.userId,
        },
      });

      await tx.activityAttendee.create({
        data: { activityId: activity.id, userId: user.userId, isHost: true },
      });

      return tx.activity.findUniqueOrThrow({
        where: { id: activity.id },
        include: ACTIVITY_INCLUDE,
      });
    });

    this.metrics.activitiesCreatedTotal.inc();
    return this.mapActivity(created, user.userId, 0);
  }

  async update(id: string, dto: UpdateActivityDto, actor: AuthenticatedUser) {
    const updated = await this.prisma.$transaction(async (tx) => {
      await this.prisma.acquireActivityLock(tx, id);

      const existing = await tx.activity.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Event not found');

      const isAdmin = actor.roles.includes(Role.Admin);
      if (existing.hostId !== actor.userId && !isAdmin) {
        throw new ForbiddenException('Only the event host or an Admin can edit this event');
      }

      const [confirmedCount, activePendingCount] = await Promise.all([
        tx.activityAttendee.count({ where: { activityId: id } }),
        tx.ticketOrder.count({
          where: {
            activityId: id,
            status: TicketOrderStatus.Pending,
            expiresAt: { gt: new Date() },
          },
        }),
      ]);

      const committedSeats = confirmedCount + activePendingCount;
      if (dto.maxCapacity < committedSeats) {
        throw new ConflictException(
          `Cannot reduce capacity below ${committedSeats} committed seats (${confirmedCount} attending + ${activePendingCount} active checkouts)`,
        );
      }

      const result = await tx.activity.updateMany({
        where: { id, version: existing.version },
        data: {
          title: dto.title.trim(),
          description: dto.description.trim(),
          category: dto.category.trim(),
          date: new Date(dto.date),
          city: dto.city.trim(),
          venue: dto.venue.trim(),
          latitude: dto.latitude,
          longitude: dto.longitude,
          maxCapacity: dto.maxCapacity,
          priceCents: dto.priceCents,
          currency: (dto.currency || existing.currency).toUpperCase(),
          ...(dto.coverImageUrl !== undefined ? { coverImageUrl: dto.coverImageUrl } : {}),
          version: { increment: 1 },
        },
      });

      if (result.count === 0) {
        throw new ConflictException('Concurrent modification detected; please retry');
      }

      return tx.activity.findUniqueOrThrow({ where: { id }, include: ACTIVITY_INCLUDE });
    });

    this.eventEmitter.emit(DOMAIN_EVENTS.ACTIVITY_UPDATED, {
      activityId: updated.id,
      title: updated.title,
      attendeeIds: updated.attendees
        .filter((a) => a.userId !== actor.userId)
        .map((a) => a.userId),
    });

    return this.mapActivity(updated, actor.userId);
  }

  async delete(id: string, actor: AuthenticatedUser) {
    const existing = await this.prisma.activity.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Event not found');

    const isAdmin = actor.roles.includes(Role.Admin);
    if (existing.hostId !== actor.userId && !isAdmin) {
      throw new ForbiddenException('Only the event host or an Admin can delete this event');
    }

    await this.prisma.activity.delete({ where: { id } });
    return { deleted: true, id };
  }

  async uploadCover(id: string, file: Express.Multer.File, actor: AuthenticatedUser) {
    if (!file?.buffer) throw new BadRequestException('No cover image file uploaded');

    const existing = await this.prisma.activity.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Event not found');

    const isAdmin = actor.roles.includes(Role.Admin);
    if (existing.hostId !== actor.userId && !isAdmin) {
      throw new ForbiddenException('Only the event host or an Admin can update the event cover');
    }

    const uploaded = await this.photoStorage.uploadImage(file.buffer, 'covers');

    await this.prisma.activity.update({
      where: { id },
      data: { coverImageUrl: uploaded.url, version: { increment: 1 } },
    });

    return { coverImageUrl: uploaded.url };
  }

  /**
   * Concurrency-safe RSVP & FIFO Waitlist toggle serialized under `pg_advisory_xact_lock('activity:' || id)`.
   */
  async toggleAttendance(id: string, actor: AuthenticatedUser) {
    const outcome = await this.prisma.$transaction(async (tx) => {
      await this.prisma.acquireActivityLock(tx, id);

      const activity = await tx.activity.findUnique({ where: { id } });
      if (!activity) throw new NotFoundException('Event not found');

      // Host clicking attend toggles event cancellation state
      if (activity.hostId === actor.userId) {
        const nextCancelled = !activity.isCancelled;
        await tx.activity.update({
          where: { id },
          data: { isCancelled: nextCancelled, version: { increment: 1 } },
        });
        const attendees = await tx.activityAttendee.findMany({
          where: { activityId: id, userId: { not: actor.userId } },
          select: { userId: true },
        });
        return {
          status: nextCancelled ? 'cancelled' : 'reactivated',
          promoted: null,
          activityTitle: activity.title,
          notifyAttendees: attendees.map((a) => a.userId),
          isCancelled: nextCancelled,
        };
      }

      if (activity.isCancelled) {
        throw new BadRequestException('Cannot modify attendance for a cancelled event');
      }

      const existingAttendance = await tx.activityAttendee.findUnique({
        where: { activityId_userId: { activityId: id, userId: actor.userId } },
      });

      // Leaving confirmed attendance
      if (existingAttendance) {
        if (activity.priceCents > 0) {
          throw new BadRequestException(
            'Paid tickets must be refunded by an administrator rather than un-RSVPing directly',
          );
        }

        await tx.activityAttendee.delete({
          where: { activityId_userId: { activityId: id, userId: actor.userId } },
        });

        const promoted = await this.waitlistService.promoteNextInLine(tx, id);
        return { status: 'left', promoted };
      }

      // Check if user is already on the waitlist -> leave waitlist
      const existingWaitlist = await tx.waitlistEntry.findUnique({
        where: { activityId_userId: { activityId: id, userId: actor.userId } },
      });
      if (existingWaitlist) {
        await tx.waitlistEntry.delete({ where: { id: existingWaitlist.id } });
        return { status: 'left_waitlist', promoted: null };
      }

      // Joining an event
      const [confirmedCount, activePendingCount] = await Promise.all([
        tx.activityAttendee.count({ where: { activityId: id } }),
        tx.ticketOrder.count({
          where: {
            activityId: id,
            status: TicketOrderStatus.Pending,
            expiresAt: { gt: new Date() },
          },
        }),
      ]);

      const isFull = confirmedCount + activePendingCount >= activity.maxCapacity;

      if (activity.priceCents > 0 && !isFull) {
        throw new BadRequestException('This is a paid event. Please complete checkout to reserve a seat.');
      }

      if (isFull) {
        await tx.waitlistEntry.create({
          data: { activityId: id, userId: actor.userId },
        });
        const position = await tx.waitlistEntry.count({ where: { activityId: id } });
        return { status: 'waitlisted', waitlistPosition: position, promoted: null };
      }

      await tx.activityAttendee.create({
        data: { activityId: id, userId: actor.userId, isHost: false },
      });

      return { status: 'joined', promoted: null };
    });

    if (outcome.status === 'joined' || outcome.status === 'left' || outcome.status === 'waitlisted') {
      this.metrics.attendanceActionsTotal.inc({ action: outcome.status });
    }

    if (outcome.promoted) {
      this.waitlistService.dispatchPromotionSideEffects(outcome.promoted);
    }

    if (outcome.status === 'cancelled' || outcome.status === 'reactivated') {
      this.eventEmitter.emit(DOMAIN_EVENTS.ACTIVITY_CANCELLED, {
        activityId: id,
        title: outcome.activityTitle,
        isCancelled: outcome.isCancelled,
        attendeeIds: outcome.notifyAttendees ?? [],
      });
    }

    return {
      status: outcome.status,
      ...('waitlistPosition' in outcome ? { waitlistPosition: outcome.waitlistPosition } : {}),
    };
  }

  private async getPendingCountsMap(activityIds: string[]): Promise<Map<string, number>> {
    if (activityIds.length === 0) return new Map();
    const grouped = await this.prisma.ticketOrder.groupBy({
      by: ['activityId'],
      where: {
        activityId: { in: activityIds },
        status: TicketOrderStatus.Pending,
        expiresAt: { gt: new Date() },
      },
      _count: { _all: true },
    });
    return new Map(grouped.map((g) => [g.activityId, g._count._all]));
  }
}
