import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { StoreOffersController } from './store-offers.controller';
import { StoreOffersNestedController } from './store-offers-nested.controller';
import { StoreOffersService } from './store-offers.service';

@Module({
  imports: [NotificationsModule],
  controllers: [StoreOffersNestedController, StoreOffersController],
  providers: [StoreOffersService],
  exports: [StoreOffersService],
})
export class StoreOffersModule {}
