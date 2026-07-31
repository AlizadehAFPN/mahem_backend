import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { StoreExpiryCron } from './store-expiry.cron';
import { StoresController } from './stores.controller';
import { StoresService } from './stores.service';

@Module({
  imports: [NotificationsModule],
  controllers: [StoresController],
  providers: [StoresService, StoreExpiryCron],
  exports: [StoresService],
})
export class StoresModule {}
