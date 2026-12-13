import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';
import { RedisService } from './redis/redis.service';
import { MetricsService } from './metrics/metrics.service';

@Global()
@Module({
  providers: [PrismaService, RedisService, MetricsService],
  exports: [PrismaService, RedisService, MetricsService],
})
export class CommonModule {}
