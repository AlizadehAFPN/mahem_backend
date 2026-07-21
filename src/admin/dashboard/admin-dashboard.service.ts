import { Injectable } from '@nestjs/common';
import { ApprovalStatus, ReportStatus, Role } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AdminDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats() {
    const [
      totalUsers,
      totalAdmins,
      pendingAdvertisements,
      pendingStores,
      pendingJobs,
      pendingStoreOffers,
      pendingReports,
      totalAdvertisements,
      totalStores,
      totalJobs,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({
        where: { role: { in: [Role.ADMIN, Role.SUPER_ADMIN] } },
      }),
      this.prisma.advertisement.count({
        where: { approvalStatus: ApprovalStatus.PENDING },
      }),
      this.prisma.store.count({ where: { approvalStatus: ApprovalStatus.PENDING } }),
      this.prisma.job.count({ where: { approvalStatus: ApprovalStatus.PENDING } }),
      this.prisma.storeOffer.count({ where: { approvalStatus: ApprovalStatus.PENDING } }),
      this.prisma.report.count({ where: { status: ReportStatus.PENDING } }),
      this.prisma.advertisement.count(),
      this.prisma.store.count(),
      this.prisma.job.count(),
    ]);

    return {
      users: { total: totalUsers, admins: totalAdmins },
      pendingReview: {
        advertisements: pendingAdvertisements,
        stores: pendingStores,
        jobs: pendingJobs,
        storeOffers: pendingStoreOffers,
        reports: pendingReports,
        total:
          pendingAdvertisements +
          pendingStores +
          pendingJobs +
          pendingStoreOffers +
          pendingReports,
      },
      listings: {
        advertisements: totalAdvertisements,
        stores: totalStores,
        jobs: totalJobs,
      },
    };
  }
}
