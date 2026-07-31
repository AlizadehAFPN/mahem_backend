import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { PushModule } from '../push/push.module';
import { AdvertisementExpiryCron } from './advertisement-expiry.cron';
import { AdvertisementsController } from './advertisements.controller';
import { AdvertisementsService } from './advertisements.service';

@Module({
  imports: [NotificationsModule, PushModule],
  controllers: [AdvertisementsController],
  providers: [AdvertisementsService, AdvertisementExpiryCron],
  exports: [AdvertisementsService],
})
export class AdvertisementsModule {}
