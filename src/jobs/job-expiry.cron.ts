import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ListingStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

// Sweeps for ACTIVE job postings whose expiresAt has passed and archives
// them. Mirrors AdvertisementExpiryCron. See Job.expiresAt (granted at
// creation and extended by JobExpirySetting.expiryDays on a later renewal
// confirmation, see JobsService.confirmPayment) — this is the only place
// status flips to ARCHIVED for a Job; reactivation only happens via renew()
// + an admin's confirmPayment.
@Injectable()
export class JobExpiryCron {
  private readonly logger = new Logger(JobExpiryCron.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron(CronExpression.EVERY_HOUR)
  async archiveExpired() {
    const { count } = await this.prisma.job.updateMany({
      where: {
        status: ListingStatus.ACTIVE,
        expiresAt: { lt: new Date() },
      },
      data: { status: ListingStatus.ARCHIVED },
    });
    if (count > 0) {
      this.logger.log(`Archived ${count} expired job posting(s)`);
    }
  }
}
