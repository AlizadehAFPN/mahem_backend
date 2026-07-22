import { Module } from '@nestjs/common';
import { DiscountAlertsController } from './discount-alerts.controller';
import { DiscountAlertsService } from './discount-alerts.service';

@Module({
  controllers: [DiscountAlertsController],
  providers: [DiscountAlertsService],
  exports: [DiscountAlertsService],
})
export class DiscountAlertsModule {}
