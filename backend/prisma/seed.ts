import { PrismaClient, Role, TicketOrderStatus } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

export const DEMO_PASSWORD = 'Gatherly@2026!';

export async function seedDatabase(client: PrismaClient = prisma): Promise<void> {
  const passwordHash = await argon2.hash(DEMO_PASSWORD, { type: argon2.argon2id });

  const demoUsers = [
    {
      email: 'admin@gatherly.dev',
      username: 'alex_admin',
      displayName: 'Alex Mercer',
      bio: 'Platform architect & community operations lead at Gatherly.',
      imageUrl: '/images/avatars/alex.jpg',
      roles: [Role.Admin, Role.Organizer, Role.User],
      emailVerified: true,
      isProtectedOwner: true,
    },
    {
      email: 'organizer@gatherly.dev',
      username: 'maya_organizer',
      displayName: 'Maya Lin',
      bio: 'Principal Systems Engineer organizing TypeScript, NestJS, and Distributed Systems summits worldwide.',
      imageUrl: '/images/avatars/maya.jpg',
      roles: [Role.Organizer, Role.User],
      emailVerified: true,
      isProtectedOwner: false,
    },
    {
      email: 'moderator@gatherly.dev',
      username: 'liam_moderator',
      displayName: 'Liam O\'Connor',
      bio: 'Open-source maintainer and community moderator keeping technical Q&A constructive and welcoming.',
      imageUrl: '/images/avatars/liam.jpg',
      roles: [Role.Moderator, Role.User],
      emailVerified: true,
      isProtectedOwner: false,
    },
    {
      email: 'user@gatherly.dev',
      username: 'sara_dev',
      displayName: 'Sara Patel',
      bio: 'Full-stack TypeScript engineer exploring cloud-native architectures, AI agents, and design systems.',
      imageUrl: '/images/avatars/sara.png',
      roles: [Role.User],
      emailVerified: true,
      isProtectedOwner: false,
    },
  ];

  const usersByUsername = new Map<string, { id: string; username: string }>();

  for (const u of demoUsers) {
    const record = await client.user.upsert({
      where: { email: u.email },
      update: {
        displayName: u.displayName,
        bio: u.bio,
        imageUrl: u.imageUrl,
        roles: u.roles,
        emailVerified: true,
        isProtectedOwner: u.isProtectedOwner,
      },
      create: {
        ...u,
        passwordHash,
      },
    });
    usersByUsername.set(u.username, { id: record.id, username: record.username });
  }

  const organizerId = usersByUsername.get('maya_organizer')!.id;
  const adminId = usersByUsername.get('alex_admin')!.id;
  const modId = usersByUsername.get('liam_moderator')!.id;
  const userId = usersByUsername.get('sara_dev')!.id;

  // Seed follow relationships idempotently
  await client.userFollowing.upsert({
    where: { observerId_targetId: { observerId: userId, targetId: organizerId } },
    update: {},
    create: { observerId: userId, targetId: organizerId },
  });
  await client.userFollowing.upsert({
    where: { observerId_targetId: { observerId: modId, targetId: organizerId } },
    update: {},
    create: { observerId: modId, targetId: organizerId },
  });

  const now = new Date();
  const daysFromNow = (days: number, hour = 18): Date => {
    const d = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    d.setUTCHours(hour, 0, 0, 0);
    return d;
  };

  const activities = [
    {
      slug: 'nestjs-production-architecture-london',
      title: 'NestJS Production Architecture & Distributed Queues',
      description:
        'Deep dive into modular monoliths, Prisma advisory locking, BullMQ queue topologies, OpenTelemetry tracing, and zero-downtime deployments with live production benchmarks.',
      category: 'Backend',
      date: daysFromNow(5, 18),
      city: 'London',
      venue: 'Shoreditch Exchange, 35 Kingsland Rd',
      latitude: 51.5273,
      longitude: -0.0777,
      maxCapacity: 80,
      priceCents: 0,
      currency: 'USD',
      coverImageUrl: '/images/events/backend.jpg',
      hostId: organizerId,
    },
    {
      slug: 'global-cloud-native-summit-berlin',
      title: 'Cloud-Native & Kubernetes Engineering Summit',
      description:
        'Full-day hands-on summit covering service meshes, eBPF observability, Postgres high availability, and multi-region failover strategies with senior SREs.',
      category: 'DevOps',
      date: daysFromNow(12, 10),
      city: 'Berlin',
      venue: 'Factory Berlin, Rheinsberger Str. 76',
      latitude: 52.5364,
      longitude: 13.3944,
      maxCapacity: 150,
      priceCents: 4900,
      currency: 'USD',
      coverImageUrl: '/images/events/devops.jpg',
      hostId: organizerId,
    },
    {
      slug: 'applied-ai-agents-workshop-sf',
      title: 'Applied AI Agents & Tool-Use Systems Workshop',
      description:
        'Build deterministic tool-calling agent loops, evaluation harnesses, structured outputs, and streaming UX with TypeScript and Next.js 15.',
      category: 'AI & ML',
      date: daysFromNow(18, 17),
      city: 'San Francisco',
      venue: 'Mission Bay Conference Center, 1675 Owens St',
      latitude: 37.7678,
      longitude: -122.3935,
      maxCapacity: 60,
      priceCents: 3500,
      currency: 'USD',
      coverImageUrl: '/images/events/ai-ml.jpg',
      hostId: adminId,
    },
    {
      slug: 'nextjs-design-systems-amsterdam',
      title: 'Next.js App Router, BFF Security & Editorial Design Systems',
      description:
        'Learn how to design Zero-JWT BFF authentication, crisp accessible interfaces, and blazing-fast React Server Component streams.',
      category: 'Frontend',
      date: daysFromNow(8, 18),
      city: 'Amsterdam',
      venue: 'TQ Tech Hub, Singel 542',
      latitude: 52.3667,
      longitude: 4.8945,
      maxCapacity: 45,
      priceCents: 0,
      currency: 'USD',
      coverImageUrl: '/images/events/frontend.jpg',
      hostId: organizerId,
    },
    {
      slug: 'postgres-internals-concurrency-tokyo',
      title: 'PostgreSQL Internals: MVCC, Advisory Locks & Query Plans',
      description:
        'Eliminate race conditions and seat overbooking forever. Practical lab covering advisory locks, optimistic concurrency, indexing strategies, and EXPLAIN ANALYZE.',
      category: 'Data',
      date: daysFromNow(22, 11),
      city: 'Tokyo',
      venue: 'Shibuya Cast Space, 1-23-21 Shibuya',
      latitude: 35.6621,
      longitude: 139.7024,
      maxCapacity: 40,
      priceCents: 2500,
      currency: 'USD',
      coverImageUrl: '/images/events/data.jpg',
      hostId: adminId,
    },
    {
      slug: 'zero-trust-api-security-austin',
      title: 'Zero-Trust API Security, Passkeys & Token Rotation',
      description:
        'Hands-on threat modeling for modern web apps: CSRF hardening, Argon2id, refresh token reuse detection, and real-time single-use ticket exchange.',
      category: 'Security',
      date: daysFromNow(15, 19),
      city: 'Austin',
      venue: 'Capital Factory, 701 Brazos St',
      latitude: 30.2689,
      longitude: -97.7406,
      maxCapacity: 2, // Small capacity to easily showcase waitlist promotion!
      priceCents: 0,
      currency: 'USD',
      coverImageUrl: '/images/events/security.jpg',
      hostId: organizerId,
    },
    {
      slug: 'distributed-typescript-meetup-cairo',
      title: 'Full-Stack TypeScript & Real-Time WebSockets Meetup',
      description:
        'Community lightning talks and live architecture teardowns covering Socket.IO Redis adapters, Server-Sent Events, and Prisma performance tuning.',
      category: 'Backend',
      date: daysFromNow(9, 18),
      city: 'Cairo',
      venue: 'GrEEK Campus, Downtown Cairo',
      latitude: 30.0444,
      longitude: 31.2357,
      maxCapacity: 90,
      priceCents: 0,
      currency: 'USD',
      coverImageUrl: '/images/events/typescript.jpg',
      hostId: organizerId,
    },
    {
      slug: 'product-engineering-leadership-toronto',
      title: 'Engineering Craft, Testing & Spec-Driven Delivery',
      description:
        'How high-performing teams pair Spec-Driven Development, Architecture Fitness Tests, and Playwright E2E automation to ship fearlessly.',
      category: 'Career',
      date: daysFromNow(27, 17),
      city: 'Toronto',
      venue: 'MaRS Discovery District, 101 College St',
      latitude: 43.6596,
      longitude: -79.3888,
      maxCapacity: 70,
      priceCents: 1900,
      currency: 'USD',
      coverImageUrl: '/images/events/career.jpg',
      hostId: adminId,
    },
  ];

  const createdActivities: { id: string; slug: string; hostId: string; priceCents: number }[] = [];

  for (const act of activities) {
    const record = await client.activity.upsert({
      where: { slug: act.slug },
      update: { coverImageUrl: act.coverImageUrl },
      create: act,
    });
    createdActivities.push(record);

    // Ensure host is registered as attending host
    await client.activityAttendee.upsert({
      where: { activityId_userId: { activityId: record.id, userId: act.hostId } },
      update: { isHost: true },
      create: { activityId: record.id, userId: act.hostId, isHost: true },
    });
  }

  // Seed sample attendance, comments, and a confirmed sandbox ticket for demo richness
  const firstFree = createdActivities.find((a) => a.slug === 'nestjs-production-architecture-london');
  const paidSummit = createdActivities.find((a) => a.slug === 'global-cloud-native-summit-berlin');
  const tinyEvent = createdActivities.find((a) => a.slug === 'zero-trust-api-security-austin');

  if (firstFree) {
    for (const uid of [userId, modId]) {
      await client.activityAttendee.upsert({
        where: { activityId_userId: { activityId: firstFree.id, userId: uid } },
        update: {},
        create: { activityId: firstFree.id, userId: uid, isHost: false },
      });
    }

    const existingComments = await client.comment.count({ where: { activityId: firstFree.id } });
    if (existingComments === 0) {
      await client.comment.createMany({
        data: [
          {
            activityId: firstFree.id,
            authorId: organizerId,
            body: 'Welcome everyone! Drop your NestJS or Prisma concurrency questions here ahead of the session.',
          },
          {
            activityId: firstFree.id,
            authorId: userId,
            body: 'Excited for the BullMQ + advisory lock walkthrough — will the benchmark repository be shared?',
          },
        ],
      });
    }
  }

  if (tinyEvent) {
    // Fill capacity (host + moderator = 2/2) so Sara can test waitlist!
    await client.activityAttendee.upsert({
      where: { activityId_userId: { activityId: tinyEvent.id, userId: modId } },
      update: {},
      create: { activityId: tinyEvent.id, userId: modId, isHost: false },
    });
  }

  if (paidSummit) {
    const existingOrder = await client.ticketOrder.findFirst({
      where: { activityId: paidSummit.id, userId },
    });
    if (!existingOrder) {
      await client.ticketOrder.create({
        data: {
          activityId: paidSummit.id,
          userId,
          status: TicketOrderStatus.Paid,
          amountCents: paidSummit.priceCents,
          currency: 'USD',
          stripeSessionId: `cs_sandbox_seed_${paidSummit.id.slice(0, 8)}`,
          isSandbox: true,
          checkInCode: 'GATHERLY-DEMO-2026',
          expiresAt: new Date(now.getTime() + 30 * 60 * 1000),
        },
      });
      await client.activityAttendee.upsert({
        where: { activityId_userId: { activityId: paidSummit.id, userId } },
        update: {},
        create: { activityId: paidSummit.id, userId, isHost: false },
      });
    }
  }

  console.log('Seed completed: 4 demo accounts and 8 global Gatherly events ready.');
}

if (require.main === module) {
  seedDatabase()
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
