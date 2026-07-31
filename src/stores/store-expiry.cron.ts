import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ListingStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

// Sweeps for ACTIVE stores whose subscriptionExpiresAt has passed and
// archives them. Mirrors AdvertisementExpiryCron. See
// Store.subscriptionExpiresAt (extended by StoreExpirySetting.expiryDays in
// StoresService.confirmPayment) — this is the only place status flips to
// ARCHIVED for a Store; reactivation only happens via renew() + an admin's
// confirmPayment.
@Injectable()
export class StoreExpiryCron {
  private readonly logger = new Logger(StoreExpiryCron.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron(CronExpression.EVERY_HOUR)
  async archiveExpired() {
    const { count } = await this.prisma.store.updateMany({
      where: {
        status: ListingStatus.ACTIVE,
        subscriptionExpiresAt: { lt: new Date() },
      },
      data: { status: ListingStatus.ARCHIVED },
    });
    if (count > 0) {
      this.logger.log(`Archived ${count} expired store(s)`);
    }
  }
}
