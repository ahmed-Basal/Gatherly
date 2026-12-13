import { Module } from '@nestjs/common';
import { ProfilesController } from './profiles.controller';
import { ProfilesService } from './profiles.service';
import { PhotoStorageService } from './photo-storage.service';

@Module({
  controllers: [ProfilesController],
  providers: [ProfilesService, PhotoStorageService],
  exports: [ProfilesService, PhotoStorageService],
})
export class ProfilesModule {}
