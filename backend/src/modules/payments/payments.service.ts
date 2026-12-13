import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma, Role, TicketOrderStatus } from '@prisma/client';
import Stripe from 'stripe';
import { PrismaService } from '../../common/prisma/prisma.service';
import { MetricsService } from '../../common/metrics/metrics.service';
import { AuthenticatedUser } from '../../common/decorators/auth.decorators';
import { DOMAIN_EVENTS } from '../../common/constants/queues.constants';
import { generateCheckInCode } from '../../common/utils/slug.util';
import { AuditService } from '../audit/audit.service';
import { MailService, escapeHtml, renderGatherlyEmail } from '../mail/mail.service';
import { WaitlistService } from '../activities/waitlist.service';
import { StripeService } from './stripe.service';

const HOLD_MINUTES = 30;

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly stripeService: StripeService,
    private readonly waitlistService: WaitlistService,
    private readonly auditService: AuditService,
    private readonly mailService: MailService,
    private readonly metrics: MetricsService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async createCheckout(
    activityId: string,
    actor: AuthenticatedUser,
    idempotencyKey?: string,
  ) {
    const cleanKey = idempotencyKey?.trim()
      ? `${actor.userId}:checkout:${activityId}:${idempotencyKey.trim()}`
      : undefined;

    // Step 1: Under canonical `activity:{id}` advisory lock, verify idempotency, capacity & reserve seat
    const reservation = await this.prisma.$transaction(async (tx) => {
      await this.prisma.acquireActivityLock(tx, activityId);

      if (cleanKey) {
        const cached = await tx.idempotencyRecord.findUnique({ where: { key: cleanKey } });
        if (cached && cached.expiresAt > new Date()) {
          return { replayed: true as const, payload: JSON.parse(cached.responseJson) };
        }
      }

      const activity = await tx.activity.findUnique({ where: { id: activityId } });
      if (!activity) throw new NotFoundException('Event not found');
      if (activity.isCancelled) throw new BadRequestException('Cannot buy tickets for a cancelled event');
      if (activity.priceCents <= 0) {
        throw new BadRequestException('This event is free; use RSVP instead of checkout');
      }

      const alreadyAttending = await tx.activityAttendee.findUnique({
        where: { activityId_userId: { activityId, userId: actor.userId } },
      });
      if (alreadyAttending) {
        throw new ConflictException('You already hold a confirmed ticket for this event');
      }

      const now = new Date();
      // Reuse active pending order if user already initiated checkout within hold window
      const existingPending = await tx.ticketOrder.findFirst({
        where: {
          activityId,
          userId: actor.userId,
          status: TicketOrderStatus.Pending,
          expiresAt: { gt: now },
        },
      });
      if (existingPending && existingPending.stripeSessionId) {
        const clientUrl = this.config.get<string>('app.clientAppUrl') || 'http://localhost:3000';
        return {
          replayed: true as const,
          payload: {
            orderId: existingPending.id,
            sessionId: existingPending.stripeSessionId,
            checkoutUrl: existingPending.isSandbox
              ? `${clientUrl}/payment/checkout?orderId=${encodeURIComponent(existingPending.id)}`
              : `${clientUrl}/payment/checkout?orderId=${encodeURIComponent(existingPending.id)}`,
            isSandbox: existingPending.isSandbox,
            expiresAt: existingPending.expiresAt.toISOString(),
          },
        };
      }

      const [confirmedCount, activePendingCount] = await Promise.all([
        tx.activityAttendee.count({ where: { activityId } }),
        tx.ticketOrder.count({
          where: { activityId, status: TicketOrderStatus.Pending, expiresAt: { gt: now } },
        }),
      ]);

      if (confirmedCount + activePendingCount >= activity.maxCapacity) {
        throw new ConflictException('This event is currently sold out; join the waitlist instead');
      }

      const expiresAt = new Date(now.getTime() + HOLD_MINUTES * 60 * 1000);
      const order = await tx.ticketOrder.create({
        data: {
          activityId,
          userId: actor.userId,
          status: TicketOrderStatus.Pending,
          amountCents: activity.priceCents,
          currency: activity.currency,
          isSandbox: !this.stripeService.isLiveConfigured,
          expiresAt,
        },
      });

      return {
        replayed: false as const,
        order,
        activityTitle: activity.title,
      };
    });

    if (reservation.replayed) {
      return reservation.payload;
    }

    // Step 2: Create Stripe checkout session OUTSIDE database transaction
    const clientUrl = this.config.get<string>('app.clientAppUrl') || 'http://localhost:3000';
    let session: { sessionId: string; checkoutUrl: string; isSandbox: boolean };
    try {
      session = await this.stripeService.createCheckoutSession({
        orderId: reservation.order.id,
        activityId,
        activityTitle: reservation.activityTitle,
        amountCents: reservation.order.amountCents,
        currency: reservation.order.currency,
        customerEmail: actor.email,
        successUrl: `${clientUrl}/payment/success?orderId=${encodeURIComponent(reservation.order.id)}`,
        cancelUrl: `${clientUrl}/activities/${activityId}?checkout=cancelled`,
        expiresAtEpochSeconds: Math.floor(reservation.order.expiresAt.getTime() / 1000),
      });
    } catch (err) {
      // Mark pending order failed so seat is released immediately
      await this.prisma.ticketOrder.update({
        where: { id: reservation.order.id },
        data: { status: TicketOrderStatus.Failed, version: { increment: 1 } },
      });
      this.metrics.paymentsTotal.inc({ outcome: 'failed', mode: 'stripe' });
      throw err;
    }

    const responsePayload = {
      orderId: reservation.order.id,
      sessionId: session.sessionId,
      checkoutUrl: session.checkoutUrl,
      isSandbox: session.isSandbox,
      expiresAt: reservation.order.expiresAt.toISOString(),
    };

    await this.prisma.$transaction(async (tx) => {
      await tx.ticketOrder.update({
        where: { id: reservation.order.id },
        data: {
          stripeSessionId: session.sessionId,
          isSandbox: session.isSandbox,
          version: { increment: 1 },
        },
      });

      if (cleanKey) {
        await tx.idempotencyRecord.upsert({
          where: { key: cleanKey },
          update: {
            responseJson: JSON.stringify(responsePayload),
            statusCode: 200,
          },
          create: {
            key: cleanKey,
            userId: actor.userId,
            endpoint: `/api/payments/checkout/${activityId}`,
            statusCode: 200,
            responseJson: JSON.stringify(responsePayload),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });
      }
    });

    return responsePayload;
  }

  async sandboxCompleteOrder(orderId: string, actor: AuthenticatedUser) {
    const orderLookup = await this.prisma.ticketOrder.findUnique({
      where: { id: orderId },
      include: { activity: true, user: true },
    });

    if (!orderLookup) throw new NotFoundException('Order not found');
    if (orderLookup.userId !== actor.userId && !actor.roles.includes(Role.Admin)) {
      throw new ForbiddenException('You cannot complete another user\'s order');
    }
    if (!orderLookup.isSandbox) {
      throw new ForbiddenException('Live Stripe orders cannot be completed via the sandbox endpoint');
    }

    const outcome = await this.prisma.$transaction(async (tx) => {
      await this.prisma.acquireActivityLock(tx, orderLookup.activityId);

      const order = await tx.ticketOrder.findUniqueOrThrow({ where: { id: orderId } });

      // Idempotent double-click handling
      if (order.status === TicketOrderStatus.Paid) {
        return { alreadyPaid: true, order };
      }

      if (order.status !== TicketOrderStatus.Pending || order.expiresAt < new Date()) {
        throw new ConflictException('Order has expired or is no longer pending');
      }

      const checkInCode = generateCheckInCode();
      const updated = await tx.ticketOrder.updateMany({
        where: { id: order.id, version: order.version, status: TicketOrderStatus.Pending },
        data: {
          status: TicketOrderStatus.Paid,
          checkInCode,
          version: { increment: 1 },
        },
      });

      if (updated.count === 0) {
        throw new ConflictException('Concurrent order update detected; please refresh');
      }

      await tx.activityAttendee.upsert({
        where: { activityId_userId: { activityId: order.activityId, userId: order.userId } },
        update: {},
        create: { activityId: order.activityId, userId: order.userId, isHost: false },
      });

      // Remove from waitlist if present
      await tx.waitlistEntry.deleteMany({
        where: { activityId: order.activityId, userId: order.userId },
      });

      const refreshed = await tx.ticketOrder.findUniqueOrThrow({ where: { id: order.id } });
      return { alreadyPaid: false, order: refreshed };
    });

    if (!outcome.alreadyPaid) {
      this.metrics.paymentsTotal.inc({ outcome: 'paid', mode: 'sandbox' });
      await this.dispatchTicketConfirmation(
        orderLookup.user.email,
        orderLookup.user.displayName,
        orderLookup.user.id,
        orderLookup.activity.id,
        orderLookup.activity.title,
        outcome.order.checkInCode!,
      );
    }

    return this.mapOrder(outcome.order, orderLookup.activity);
  }

  async processStripeWebhook(rawBody: Buffer, signature: string) {
    let event: Stripe.Event;
    try {
      event = this.stripeService.constructWebhookEvent(rawBody, signature);
    } catch (err) {
      throw new BadRequestException(`Webhook signature verification failed: ${(err as Error).message}`);
    }

    // Atomic deduplication via PK insert
    try {
      await this.prisma.processedWebhookEvent.create({
        data: { eventId: event.id, eventType: event.type },
      });
    } catch (err) {
      if ((err as Prisma.PrismaClientKnownRequestError).code === 'P2002') {
        return { duplicate: true, eventId: event.id };
      }
      throw err;
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const orderId = session.metadata?.orderId;
      const paymentIntentId =
        typeof session.payment_intent === 'string'
          ? session.payment_intent
          : session.payment_intent?.id;

      if (!orderId) return { ignored: true };

      const lookup = await this.prisma.ticketOrder.findUnique({
        where: { id: orderId },
        include: { activity: true, user: true },
      });
      if (!lookup) return { ignored: true };

      const result = await this.prisma.$transaction(async (tx) => {
        await this.prisma.acquireActivityLock(tx, lookup.activityId);
        const current = await tx.ticketOrder.findUniqueOrThrow({ where: { id: orderId } });

        if (current.status === TicketOrderStatus.Paid) {
          return { action: 'already_paid' as const };
        }

        // Late payment safety net: order already expired -> auto-refund outside tx!
        if (current.status === TicketOrderStatus.Expired || current.status === TicketOrderStatus.Failed) {
          return { action: 'late_payment_refund' as const };
        }

        const checkInCode = generateCheckInCode();
        await tx.ticketOrder.update({
          where: { id: current.id },
          data: {
            status: TicketOrderStatus.Paid,
            stripePaymentIntentId: paymentIntentId ?? null,
            checkInCode,
            version: { increment: 1 },
          },
        });

        await tx.activityAttendee.upsert({
          where: { activityId_userId: { activityId: current.activityId, userId: current.userId } },
          update: {},
          create: { activityId: current.activityId, userId: current.userId, isHost: false },
        });

        return { action: 'fulfilled' as const, checkInCode };
      });

      if (result.action === 'late_payment_refund' && paymentIntentId) {
        this.logger.error(
          `CRITICAL: Late payment webhook received for expired order ${orderId}; issuing automatic Stripe refund`,
        );
        await this.stripeService.refundPayment(paymentIntentId);
        await this.prisma.ticketOrder.update({
          where: { id: orderId },
          data: { status: TicketOrderStatus.Refunded, stripePaymentIntentId: paymentIntentId },
        });
        this.metrics.paymentsTotal.inc({ outcome: 'auto_refunded', mode: 'stripe' });
      } else if (result.action === 'fulfilled') {
        this.metrics.paymentsTotal.inc({ outcome: 'paid', mode: 'stripe' });
        await this.dispatchTicketConfirmation(
          lookup.user.email,
          lookup.user.displayName,
          lookup.user.id,
          lookup.activity.id,
          lookup.activity.title,
          result.checkInCode,
        );
      }
    } else if (event.type === 'charge.refunded') {
      const charge = event.data.object as Stripe.Charge;
      const paymentIntentId =
        typeof charge.payment_intent === 'string'
          ? charge.payment_intent
          : charge.payment_intent?.id;
      if (paymentIntentId) {
        await this.applyRefundInDatabaseByIntent(paymentIntentId, 'stripe-webhook');
      }
    }

    return { received: true, eventId: event.id };
  }

  async refundOrder(orderId: string, actor: AuthenticatedUser, ipAddress?: string) {
    const order = await this.prisma.ticketOrder.findUnique({
      where: { id: orderId },
      include: { activity: true, user: true },
    });
    if (!order) throw new NotFoundException('Ticket order not found');
    if (order.status === TicketOrderStatus.Refunded) {
      return this.mapOrder(order, order.activity);
    }
    if (order.status !== TicketOrderStatus.Paid) {
      throw new BadRequestException(`Cannot refund order in status '${order.status}'`);
    }

    // External Stripe refund executes OUTSIDE database transaction with deterministic idempotency key
    if (!order.isSandbox && order.stripePaymentIntentId) {
      await this.stripeService.refundPayment(order.stripePaymentIntentId);
    }

    const result = await this.prisma.$transaction(async (tx) => {
      await this.prisma.acquireActivityLock(tx, order.activityId);

      const fresh = await tx.ticketOrder.findUniqueOrThrow({ where: { id: orderId } });
      if (fresh.status === TicketOrderStatus.Refunded) {
        return { alreadyRefunded: true, updated: fresh, promoted: null };
      }

      const updated = await tx.ticketOrder.update({
        where: { id: orderId },
        data: { status: TicketOrderStatus.Refunded, version: { increment: 1 } },
      });

      await tx.activityAttendee.deleteMany({
        where: { activityId: order.activityId, userId: order.userId, isHost: false },
      });

      const promoted = await this.waitlistService.promoteNextInLine(tx, order.activityId);

      await this.auditService.record(
        {
          action: 'OrderRefunded',
          actorId: actor.userId,
          actorUsername: actor.username,
          entityType: 'TicketOrder',
          entityId: order.id,
          details: {
            activityId: order.activityId,
            buyerUsername: order.user.username,
            amountCents: order.amountCents,
            isSandbox: order.isSandbox,
          },
          ipAddress,
        },
        tx,
      );

      return { alreadyRefunded: false, updated, promoted };
    });

    if (!result.alreadyRefunded) {
      this.metrics.paymentsTotal.inc({
        outcome: 'refunded',
        mode: order.isSandbox ? 'sandbox' : 'stripe',
      });
      this.waitlistService.dispatchPromotionSideEffects(result.promoted);
      this.eventEmitter.emit(DOMAIN_EVENTS.TICKET_REFUNDED, {
        userId: order.userId,
        activityId: order.activityId,
        activityTitle: order.activity.title,
      });
    }

    return this.mapOrder(result.updated, order.activity);
  }

  async checkInTicket(checkInCode: string, actor: AuthenticatedUser, ipAddress?: string) {
    const normalized = checkInCode.trim().toUpperCase();
    const order = await this.prisma.ticketOrder.findUnique({
      where: { checkInCode: normalized },
      include: { activity: true, user: true },
    });

    if (!order) {
      throw new NotFoundException(`No ticket found for check-in code '${normalized}'`);
    }

    const isAdmin = actor.roles.includes(Role.Admin);
    const isOrganizer = actor.roles.includes(Role.Organizer);
    if (!isAdmin && !isOrganizer && order.activity.hostId !== actor.userId) {
      throw new ForbiddenException('Only event hosts, organizers, or admins can check in tickets');
    }

    if (order.status !== TicketOrderStatus.Paid) {
      throw new BadRequestException(`Ticket is not valid for check-in (status: ${order.status})`);
    }
    if (order.checkedInAt) {
      throw new ConflictException(
        `Ticket already checked in at ${order.checkedInAt.toISOString()}`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const res = await tx.ticketOrder.updateMany({
        where: {
          id: order.id,
          version: order.version,
          checkedInAt: null,
          status: TicketOrderStatus.Paid,
        },
        data: {
          checkedInAt: now,
          checkedInById: actor.userId,
          version: { increment: 1 },
        },
      });

      if (res.count === 0) {
        throw new ConflictException('Ticket was concurrently checked in by another scanner');
      }

      await this.auditService.record(
        {
          action: 'TicketCheckedIn',
          actorId: actor.userId,
          actorUsername: actor.username,
          entityType: 'TicketOrder',
          entityId: order.id,
          details: {
            checkInCode: normalized,
            activityId: order.activityId,
            attendeeUsername: order.user.username,
          },
          ipAddress,
        },
        tx,
      );

      return tx.ticketOrder.findUniqueOrThrow({ where: { id: order.id } });
    });

    this.metrics.ticketCheckInsTotal.inc();

    return {
      orderId: updated.id,
      checkInCode: updated.checkInCode,
      checkedInAt: updated.checkedInAt?.toISOString(),
      attendeeDisplayName: order.user.displayName,
      attendeeUsername: order.user.username,
      activityTitle: order.activity.title,
    };
  }

  async getMyOrders(userId: string) {
    const orders = await this.prisma.ticketOrder.findMany({
      where: { userId },
      include: { activity: true },
      orderBy: { createdAt: 'desc' },
    });

    return orders.map((o) => this.mapOrder(o, o.activity));
  }

  async getOrderStatus(orderId: string, actor: AuthenticatedUser) {
    const order = await this.prisma.ticketOrder.findUnique({
      where: { id: orderId },
      include: { activity: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.userId !== actor.userId && !actor.roles.includes(Role.Admin)) {
      throw new ForbiddenException('You cannot view another user\'s order');
    }
    return this.mapOrder(order, order.activity);
  }

  private async applyRefundInDatabaseByIntent(paymentIntentId: string, actorUsername: string) {
    const order = await this.prisma.ticketOrder.findFirst({
      where: { stripePaymentIntentId: paymentIntentId },
    });
    if (!order) return;

    const promoted = await this.prisma.$transaction(async (tx) => {
      await this.prisma.acquireActivityLock(tx, order.activityId);
      const fresh = await tx.ticketOrder.findUniqueOrThrow({ where: { id: order.id } });
      if (fresh.status === TicketOrderStatus.Refunded) return null;

      await tx.ticketOrder.update({
        where: { id: order.id },
        data: { status: TicketOrderStatus.Refunded, version: { increment: 1 } },
      });

      await tx.activityAttendee.deleteMany({
        where: { activityId: order.activityId, userId: order.userId, isHost: false },
      });

      await this.auditService.record(
        {
          action: 'OrderRefundedWebhook',
          actorId: null,
          actorUsername,
          entityType: 'TicketOrder',
          entityId: order.id,
          details: { paymentIntentId },
        },
        tx,
      );

      return this.waitlistService.promoteNextInLine(tx, order.activityId);
    });

    this.waitlistService.dispatchPromotionSideEffects(promoted);
  }

  private async dispatchTicketConfirmation(
    email: string,
    displayName: string,
    userId: string,
    activityId: string,
    activityTitle: string,
    checkInCode: string,
  ) {
    const clientUrl = this.config.get<string>('app.clientAppUrl') || 'http://localhost:3000';
    await this.mailService.enqueueEmail({
      to: email,
      subject: `Ticket Confirmed: ${activityTitle}`,
      html: renderGatherlyEmail(
        'Your ticket is confirmed!',
        `<p>Hi <strong>${escapeHtml(displayName)}</strong>,</p>
         <p>You are officially confirmed for <strong>${escapeHtml(activityTitle)}</strong>.</p>
         <div style="margin:18px 0;padding:16px;border-radius:12px;background:#ECFDF5;border:1px solid #A7F3D0;text-align:center;">
           <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#047857;">Venue Check-In Code</div>
           <div style="margin-top:6px;font-family:monospace;font-size:22px;font-weight:700;color:#064E3B;">${escapeHtml(checkInCode)}</div>
         </div>`,
        { label: 'View My Tickets', url: `${clientUrl}/tickets` },
      ),
    });

    this.eventEmitter.emit(DOMAIN_EVENTS.TICKET_CONFIRMED, {
      userId,
      activityId,
      activityTitle,
      checkInCode,
    });
  }

  private mapOrder(
    order: {
      id: string;
      activityId: string;
      userId: string;
      status: TicketOrderStatus;
      amountCents: number;
      currency: string;
      isSandbox: boolean;
      checkInCode: string | null;
      checkedInAt: Date | null;
      expiresAt: Date;
      createdAt: Date;
    },
    activity: {
      id: string;
      slug: string;
      title: string;
      date: Date;
      city: string;
      venue: string;
      category: string;
      coverImageUrl: string | null;
    },
  ) {
    return {
      id: order.id,
      activityId: order.activityId,
      activitySlug: activity.slug,
      activityTitle: activity.title,
      activityDate: activity.date.toISOString(),
      activityCity: activity.city,
      activityVenue: activity.venue,
      activityCategory: activity.category,
      activityCoverImageUrl: activity.coverImageUrl,
      status: order.status,
      amountCents: order.amountCents,
      currency: order.currency,
      isSandbox: order.isSandbox,
      checkInCode: order.checkInCode,
      checkedInAt: order.checkedInAt?.toISOString() ?? null,
      expiresAt: order.expiresAt.toISOString(),
      createdAt: order.createdAt.toISOString(),
    };
  }
}
