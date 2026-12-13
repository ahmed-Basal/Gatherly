import { Module } from '@nestjs/common';
import { ProfilesModule } from '../profiles/profiles.module';
import { ActivitiesController } from './activities.controller';
import { ActivitiesService } from './activities.service';
import { WaitlistService } from './waitlist.service';

@Module({
  imports: [ProfilesModule],
  controllers: [ActivitiesController],
  providers: [ActivitiesService, WaitlistService],
  exports: [ActivitiesService, WaitlistService],
})
export class ActivitiesModule {}
