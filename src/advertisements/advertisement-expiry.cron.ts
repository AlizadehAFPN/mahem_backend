import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ListingStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

// Sweeps for ACTIVE ads whose expiresAt has passed and archives them. See
// Advertisement.expiresAt (first set from AdExpirySetting.expiryDays in
// AdvertisementsService.create) and AdminAdvertisementsController's manual
// expiry/archive endpoints, which are the only other way expiresAt/status
// change outside this job.
@Injectable()
export class AdvertisementExpiryCron {
  private readonly logger = new Logger(AdvertisementExpiryCron.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron(CronExpression.EVERY_HOUR)
  async archiveExpired() {
    const { count } = await this.prisma.advertisement.updateMany({
      where: {
        status: ListingStatus.ACTIVE,
        expiresAt: { lt: new Date() },
      },
      data: { status: ListingStatus.ARCHIVED },
    });
    if (count > 0) {
      this.logger.log(`Archived ${count} expired advertisement(s)`);
    }
  }
}
