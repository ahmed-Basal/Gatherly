import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AuthController } from './modules/auth/auth.controller';
import { AuthService } from './modules/auth/auth.service';
import { ActivitiesController } from './modules/activities/activities.controller';
import { ActivitiesService } from './modules/activities/activities.service';
import { PaymentsController } from './modules/payments/payments.controller';
import { PaymentsService } from './modules/payments/payments.service';
import { CommentsController } from './modules/comments/comments.controller';
import { CommentsService } from './modules/comments/comments.service';
import { CommentsGateway } from './modules/comments/comments.gateway';
import { NotificationsController } from './modules/notifications/notifications.controller';
import { NotificationsService } from './modules/notifications/notifications.service';
import { ProfilesController } from './modules/profiles/profiles.controller';
import { ProfilesService } from './modules/profiles/profiles.service';
import { AdminController } from './modules/admin/admin.controller';
import { AdminService } from './modules/admin/admin.service';
import { AuditController } from './modules/audit/audit.controller';
import { AuditService } from './modules/audit/audit.service';
import { HealthController } from './modules/health/health.controller';
import { HealthCheckService } from '@nestjs/terminus';
import { PrismaService } from './common/prisma/prisma.service';
import { RedisService } from './common/redis/redis.service';
import { MetricsService } from './common/metrics/metrics.service';

@Module({
  controllers: [
    AuthController,
    ActivitiesController,
    PaymentsController,
    CommentsController,
    NotificationsController,
    ProfilesController,
    AdminController,
    AuditController,
    HealthController,
  ],
  providers: [
    { provide: AuthService, useValue: {} },
    { provide: ActivitiesService, useValue: {} },
    { provide: PaymentsService, useValue: {} },
    { provide: CommentsService, useValue: {} },
    { provide: CommentsGateway, useValue: {} },
    { provide: NotificationsService, useValue: {} },
    { provide: ProfilesService, useValue: {} },
    { provide: AdminService, useValue: {} },
    { provide: AuditService, useValue: {} },
    { provide: HealthCheckService, useValue: {} },
    { provide: PrismaService, useValue: {} },
    { provide: RedisService, useValue: {} },
    { provide: MetricsService, useValue: {} },
  ],
})
class OpenApiExportModule {}

async function exportOpenApi() {
  const app = await NestFactory.create(OpenApiExportModule, { logger: false });
  const config = new DocumentBuilder()
    .setTitle('Gatherly API')
    .setDescription(
      'Enterprise NestJS 11 API for global developer meetups, concurrency-safe ticketing, FIFO waitlists, real-time Q&A, SSE notifications, and admin governance.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  const outPath = path.resolve(__dirname, '..', 'openapi.v1.json');
  fs.writeFileSync(outPath, JSON.stringify(document, null, 2), 'utf8');
  console.log(`Exported OpenAPI contract to ${outPath} (${Object.keys(document.paths).length} paths)`);
  await app.close();
}

void exportOpenApi();
