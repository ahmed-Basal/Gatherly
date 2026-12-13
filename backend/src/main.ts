import { startTelemetry } from './instrumentation';
startTelemetry();

import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { Request, Response } from 'express';
import { AppModule } from './app.module';
import { PrismaService } from './common/prisma/prisma.service';
import { seedDatabase } from '../prisma/seed';

export function buildSwaggerConfig() {
  return new DocumentBuilder()
    .setTitle('Gatherly API')
    .setDescription(
      'Enterprise NestJS 11 API for global developer meetups, concurrency-safe ticketing, FIFO waitlists, real-time Socket.IO Q&A, SSE notifications, and admin governance.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    rawBody: true,
  });

  const logger = app.get(Logger);
  app.useLogger(logger);

  const configService = app.get(ConfigService);
  const port = configService.get<number>('app.port') || 5000;
  const corsOrigins = configService.get<string[]>('app.corsOrigins') || ['http://localhost:3000'];

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Requested-With'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const document = SwaggerModule.createDocument(app, buildSwaggerConfig());
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  // Expose raw OpenAPI JSON at /openapi/v1.json for live frontend codegen
  const httpAdapter = app.getHttpAdapter();
  httpAdapter.get('/openapi/v1.json', (_req: Request, res: Response) => {
    res.json(document);
  });

  app.enableShutdownHooks();

  if (configService.get<boolean>('app.seedEnabled')) {
    try {
      const prisma = app.get(PrismaService);
      await seedDatabase(prisma);
    } catch (err) {
      logger.warn(`Startup seed skipped: ${(err as Error).message}`);
    }
  }

  await app.listen(port, '0.0.0.0');
  logger.log(`Gatherly NestJS API listening on http://0.0.0.0:${port}`);
  logger.log(`Swagger UI available at http://localhost:${port}/docs`);
}

void bootstrap();
