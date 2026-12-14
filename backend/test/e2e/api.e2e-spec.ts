import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/common/prisma/prisma.service';
import { seedDatabase } from '../../prisma/seed';

const VALID_1X1_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe('Gatherly NestJS API — Full End-to-End Integration Suite', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let adminToken: string;
  let organizerToken: string;
  let modToken: string;
  let userToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication({ rawBody: true });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    await seedDatabase(prisma);

    const loginAs = async (identifier: string) => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ identifier, password: 'Gatherly@2026!' })
        .expect(200);
      return res.body.data.accessToken as string;
    };

    adminToken = await loginAs('admin@gatherly.dev');
    organizerToken = await loginAs('organizer@gatherly.dev');
    modToken = await loginAs('moderator@gatherly.dev');
    userToken = await loginAs('user@gatherly.dev');
  });

  afterAll(async () => {
    await app.close();
  });

  it('1. Health probes (/health/live, /health/ready) and Prometheus /metrics work', async () => {
    const live = await request(app.getHttpServer()).get('/health/live').expect(200);
    expect(live.body.status).toBe('ok');

    const ready = await request(app.getHttpServer()).get('/health/ready').expect(200);
    expect(ready.body.status).toBe('ok');

    const metrics = await request(app.getHttpServer()).get('/metrics').expect(200);
    expect(metrics.text).toContain('gatherly_http_requests_total');
  });

  it('2. Auth register, refresh token rotation, and reuse-detection family revocation', async () => {
    const suffix = Date.now();
    const reg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: `e2e_${suffix}@gatherly.dev`,
        username: `e2e_user_${suffix}`,
        displayName: 'E2E Tester',
        password: 'StrongPassword@2026!',
      })
      .expect(201);

    const { accessToken, refreshToken } = reg.body.data;
    expect(accessToken).toBeTruthy();

    const account = await request(app.getHttpServer())
      .get('/api/account')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(account.body.data.username).toBe(`e2e_user_${suffix}`);

    // Rotate refresh token
    const rot = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .send({ refreshToken })
      .expect(200);
    const nextRefresh = rot.body.data.refreshToken;
    expect(nextRefresh).not.toBe(refreshToken);

    // Replay revoked refresh token -> 401 AND revokes nextRefresh too!
    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .send({ refreshToken })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .send({ refreshToken: nextRefresh })
      .expect(401);
  });

  it('3. Advisory-locked RSVP, capacity shrink protection, and automatic FIFO Waitlist promotion', async () => {
    // Organizer creates a 2-seat free event (host takes seat 1/2)
    const createRes = await request(app.getHttpServer())
      .post('/api/activities')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({
        title: `FIFO Waitlist Lab ${Date.now()}`,
        description: 'Testing advisory locks and FIFO waitlist promotion end-to-end.',
        category: 'Backend',
        date: new Date(Date.now() + 7 * 86400_000).toISOString(),
        city: 'London',
        venue: 'Shoreditch Exchange',
        latitude: 51.5273,
        longitude: -0.0777,
        maxCapacity: 2,
        priceCents: 0,
      })
      .expect(201);

    const activityId = createRes.body.data.id as string;

    // Moderator takes seat 2/2
    const join1 = await request(app.getHttpServer())
      .post(`/api/activities/${activityId}/attend`)
      .set('Authorization', `Bearer ${modToken}`)
      .expect(200);
    expect(join1.body.data.status).toBe('joined');

    // Attendee joins FIFO waitlist at position #1
    const join2 = await request(app.getHttpServer())
      .post(`/api/activities/${activityId}/attend`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(join2.body.data.status).toBe('waitlisted');
    expect(join2.body.data.waitlistPosition).toBe(1);

    // Organizer cannot shrink maxCapacity below 2 committed seats
    await request(app.getHttpServer())
      .put(`/api/activities/${activityId}`)
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({
        title: 'Shrunk Event',
        description: 'Attempting illegal capacity shrink below committed seats.',
        category: 'Backend',
        date: new Date(Date.now() + 7 * 86400_000).toISOString(),
        city: 'London',
        venue: 'Shoreditch Exchange',
        latitude: 51.5273,
        longitude: -0.0777,
        maxCapacity: 1,
        priceCents: 0,
      })
      .expect(409);

    // Moderator leaves -> Attendee MUST be auto-promoted to confirmed seat!
    const leave = await request(app.getHttpServer())
      .post(`/api/activities/${activityId}/attend`)
      .set('Authorization', `Bearer ${modToken}`)
      .expect(200);
    expect(leave.body.data.status).toBe('left');

    const details = await request(app.getHttpServer())
      .get(`/api/activities/${activityId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(details.body.data.isGoing).toBe(true);
    expect(details.body.data.isWaitlisted).toBe(false);

    // Cleanup test event
    await request(app.getHttpServer())
      .delete(`/api/activities/${activityId}`)
      .set('Authorization', `Bearer ${organizerToken}`)
      .expect(200);
  });

  it('4. Paid checkout idempotency, sandbox completion, QR check-in, double-scan 409, and atomic Admin refund', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/activities')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({
        title: `Paid Summit E2E ${Date.now()}`,
        description: 'Testing full paid ticketing, idempotency, QR check-in, and admin refund.',
        category: 'DevOps',
        date: new Date(Date.now() + 10 * 86400_000).toISOString(),
        city: 'Berlin',
        venue: 'Factory Berlin',
        latitude: 52.5364,
        longitude: 13.3944,
        maxCapacity: 10,
        priceCents: 2900,
      })
      .expect(201);

    const activityId = createRes.body.data.id as string;
    const idemKey = `idem-${Date.now()}`;

    // Idempotent checkout replay
    const ck1 = await request(app.getHttpServer())
      .post(`/api/payments/checkout/${activityId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .set('Idempotency-Key', idemKey)
      .expect(200);

    const ck2 = await request(app.getHttpServer())
      .post(`/api/payments/checkout/${activityId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .set('Idempotency-Key', idemKey)
      .expect(200);

    expect(ck1.body.data.orderId).toBe(ck2.body.data.orderId);
    const orderId = ck1.body.data.orderId as string;

    // Sandbox complete (idempotent on repeat)
    const done1 = await request(app.getHttpServer())
      .post(`/api/payments/sandbox-complete/${orderId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(done1.body.data.status).toBe('Paid');
    expect(done1.body.data.checkInCode).toMatch(/^GATHERLY-/);

    const checkInCode = done1.body.data.checkInCode as string;

    const done2 = await request(app.getHttpServer())
      .post(`/api/payments/sandbox-complete/${orderId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(done2.body.data.checkInCode).toBe(checkInCode);

    // Venue QR check-in by organizer -> 200; second scan -> 409 Conflict!
    await request(app.getHttpServer())
      .post('/api/payments/check-in')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({ checkInCode })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/payments/check-in')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({ checkInCode })
      .expect(409);

    // Admin atomic refund -> Refunded + Audit log recorded
    const refund = await request(app.getHttpServer())
      .post(`/api/admin/orders/${orderId}/refund`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(refund.body.data.status).toBe('Refunded');

    const audits = await request(app.getHttpServer())
      .get('/api/admin/audit-logs?action=OrderRefunded')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(audits.body.data.items.some((i: { entityId: string }) => i.entityId === orderId)).toBe(true);

    await request(app.getHttpServer())
      .delete(`/api/activities/${activityId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('5. Profiles media magic-byte guard, PostgreSQL StoredPhoto serving, real-time tickets & RBAC', async () => {
    // Reject disguised SVG/text payload
    await request(app.getHttpServer())
      .post('/api/profiles/add-photo')
      .set('Authorization', `Bearer ${userToken}`)
      .attach('file', Buffer.from('<svg onload=alert(1)>'), 'fake.png')
      .expect(400);

    // Accept valid PNG magic bytes -> stored in DB & served back
    const upload = await request(app.getHttpServer())
      .post('/api/profiles/add-photo')
      .set('Authorization', `Bearer ${userToken}`)
      .attach('file', VALID_1X1_PNG, 'avatar.png')
      .expect(201);
    const photoUrl = upload.body.data.url as string;
    expect(photoUrl).toMatch(/^\/api\/profiles\/photos\/.+\/image$/);

    const imgRes = await request(app.getHttpServer()).get(photoUrl).expect(200);
    expect(imgRes.headers['content-type']).toContain('image/png');

    // Single-use real-time tickets
    const wsTicket = await request(app.getHttpServer())
      .post('/api/comments/ticket')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(wsTicket.body.data.ticket).toBeTruthy();

    const sseTicket = await request(app.getHttpServer())
      .post('/api/notifications/ticket')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(sseTicket.body.data.ticket).toBeTruthy();

    // Protected owner guard + RBAC enforcement
    await request(app.getHttpServer())
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/admin/users/alex_admin/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: ['User'] })
      .expect(403);
  });

  it('6. Concurrent RSVP race (Promise.all) never oversells the final seat and Admin dashboard returns trackAnalytics', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/activities')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({
        title: `Concurrency Race Test ${Date.now()}`,
        description: 'Testing parallel advisory-locked RSVPs for a single remaining seat.',
        category: 'Backend',
        date: new Date(Date.now() + 9 * 86400_000).toISOString(),
        city: 'London',
        venue: 'Shoreditch Exchange',
        latitude: 51.5273,
        longitude: -0.0777,
        maxCapacity: 2, // host = 1, only 1 seat left!
        priceCents: 0,
      })
      .expect(201);

    const activityId = createRes.body.data.id as string;

    // Fire 3 simultaneous RSVPs for the single remaining seat!
    const [r1, r2, r3] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/activities/${activityId}/attend`)
        .set('Authorization', `Bearer ${userToken}`),
      request(app.getHttpServer())
        .post(`/api/activities/${activityId}/attend`)
        .set('Authorization', `Bearer ${modToken}`),
      request(app.getHttpServer())
        .post(`/api/activities/${activityId}/attend`)
        .set('Authorization', `Bearer ${adminToken}`),
    ]);

    const statuses = [r1.body.data.status, r2.body.data.status, r3.body.data.status];
    expect(statuses.filter((s) => s === 'joined')).toHaveLength(1);
    expect(statuses.filter((s) => s === 'waitlisted')).toHaveLength(2);

    // Verify Admin dashboard returns trackAnalytics
    const dash = await request(app.getHttpServer())
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(Array.isArray(dash.body.data.trackAnalytics)).toBe(true);
    expect(dash.body.data.trackAnalytics.length).toBeGreaterThan(0);

    await request(app.getHttpServer())
      .delete(`/api/activities/${activityId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });
});
