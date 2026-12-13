import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QUEUES } from '../../common/constants/queues.constants';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { MaintenanceProcessor, MaintenanceScheduler } from './maintenance.jobs';

@Module({
  imports: [
    BullModule.registerQueue({ name: QUEUES.MAINTENANCE }),
    NotificationsModule,
  ],
  controllers: [AdminController],
  providers: [AdminService, MaintenanceScheduler, MaintenanceProcessor],
  exports: [AdminService, BullModule],
})
export class AdminModule {}
