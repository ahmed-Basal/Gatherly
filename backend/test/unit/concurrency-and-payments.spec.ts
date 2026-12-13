import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Role, TicketOrderStatus } from '@prisma/client';
import { ActivitiesService } from '../../src/modules/activities/activities.service';
import { WaitlistService } from '../../src/modules/activities/waitlist.service';
import { PaymentsService } from '../../src/modules/payments/payments.service';

describe('Concurrency, Advisory Locking, Waitlist FIFO & Payment Integrity', () => {
  it('WaitlistService promotes the earliest FIFO waitlisted user for a free event', async () => {
    const tx = {
      activity: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'act-1',
          title: 'NestJS Deep Dive',
          maxCapacity: 2,
          priceCents: 0,
          isCancelled: false,
        }),
      },
      activityAttendee: {
        count: jest.fn().mockResolvedValue(1),
        upsert: jest.fn().mockResolvedValue({}),
      },
      ticketOrder: {
        count: jest.fn().mockResolvedValue(0),
      },
      waitlistEntry: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'wl-1',
          userId: 'user-next',
          user: { id: 'user-next', email: 'next@gatherly.dev', displayName: 'Next Member' },
        }),
        delete: jest.fn().mockResolvedValue({}),
      },
    };

    const eventEmitter = { emit: jest.fn() };
    const metrics = { waitlistPromotionsTotal: { inc: jest.fn() } };
    const service = new WaitlistService(eventEmitter as never, metrics as never);

    const promoted = await service.promoteNextInLine(tx as never, 'act-1');
    expect(promoted?.userId).toBe('user-next');
    expect(tx.waitlistEntry.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { joinedAt: 'asc' } }),
    );
    expect(tx.activityAttendee.upsert).toHaveBeenCalled();

    service.dispatchPromotionSideEffects(promoted);
    expect(metrics.waitlistPromotionsTotal.inc).toHaveBeenCalledTimes(1);
    expect(eventEmitter.emit).toHaveBeenCalledWith('waitlist.promoted', promoted);
  });

  it('ActivitiesService blocks shrinking capacity below attendees + active pending checkouts under advisory lock', async () => {
    const acquireActivityLock = jest.fn().mockResolvedValue(undefined);
    const tx = {
      activity: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'act-1',
          hostId: 'host-1',
          version: 1,
          currency: 'USD',
        }),
      },
      activityAttendee: { count: jest.fn().mockResolvedValue(8) },
      ticketOrder: { count: jest.fn().mockResolvedValue(3) },
    };

    const prismaMock = {
      acquireActivityLock,
      $transaction: jest.fn((cb: (c: typeof tx) => unknown) => cb(tx)),
    };

    const service = new ActivitiesService(
      prismaMock as never,
      {} as never,
      {} as never,
      { activitiesCreatedTotal: { inc: jest.fn() } } as never,
      { emit: jest.fn() } as never,
    );

    await expect(
      service.update(
        'act-1',
        {
          title: 'Updated Event',
          description: 'Updated description with sufficient length',
          category: 'Backend',
          date: new Date(Date.now() + 86400000).toISOString(),
          city: 'London',
          venue: 'Shoreditch',
          latitude: 51.5,
          longitude: -0.07,
          maxCapacity: 10, // < 8 attendees + 3 active pending = 11!
          priceCents: 2500,
        },
        {
          userId: 'host-1',
          email: 'host@gatherly.dev',
          username: 'host',
          displayName: 'Host',
          roles: [Role.Organizer, Role.User],
        },
      ),
    ).rejects.toThrow(ConflictException);

    expect(acquireActivityLock).toHaveBeenCalledWith(tx, 'act-1');
  });

  it('PaymentsService rejects live Stripe orders on sandbox-complete endpoint', async () => {
    const prismaMock = {
      ticketOrder: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'ord-live',
          userId: 'u-1',
          activityId: 'act-1',
          isSandbox: false,
          status: TicketOrderStatus.Pending,
          activity: { id: 'act-1', title: 'Live Summit' },
          user: { id: 'u-1', email: 'u@gatherly.dev', displayName: 'User' },
        }),
      },
    };

    const service = new PaymentsService(
      prismaMock as never,
      { get: jest.fn() } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.sandboxCompleteOrder('ord-live', {
        userId: 'u-1',
        email: 'u@gatherly.dev',
        username: 'u1',
        displayName: 'User',
        roles: [Role.User],
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('PaymentsService throws 409 Conflict on concurrent double check-in scan', async () => {
    const tx = {
      ticketOrder: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    const prismaMock = {
      ticketOrder: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'ord-1',
          activityId: 'act-1',
          status: TicketOrderStatus.Paid,
          checkedInAt: null,
          version: 2,
          activity: { id: 'act-1', title: 'Summit', hostId: 'org-1' },
          user: { username: 'sara_dev', displayName: 'Sara Patel' },
        }),
      },
      $transaction: jest.fn((cb: (c: typeof tx) => unknown) => cb(tx)),
    };

    const service = new PaymentsService(
      prismaMock as never,
      { get: jest.fn() } as never,
      {} as never,
      {} as never,
      { record: jest.fn() } as never,
      {} as never,
      { ticketCheckInsTotal: { inc: jest.fn() } } as never,
      {} as never,
    );

    await expect(
      service.checkInTicket('GATHERLY-ABCD-1234', {
        userId: 'org-1',
        email: 'organizer@gatherly.dev',
        username: 'maya_organizer',
        displayName: 'Maya Lin',
        roles: [Role.Organizer, Role.User],
      }),
    ).rejects.toThrow(ConflictException);
  });
});
