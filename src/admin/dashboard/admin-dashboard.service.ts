import { Injectable } from '@nestjs/common';
import {
  ApprovalStatus,
  ReportStatus,
  Role,
} from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

// Same root as AdvertisementsService's DISCOUNT_ROOT_SLUG. تخفیف‌یاب ads are
// still Advertisement rows, but the admin panel moderates them on their own
// page (/dashboard/discounts, filtered by parentCategoryId) — so they have
// to be counted separately here too, or the dashboard's "آگهی‌ها" card sends
// admins to a list that doesn't contain the pending items it counted.
const DISCOUNT_ROOT_SLUG = 'تخفیف-یاب';

@Injectable()
export class AdminDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats() {
    const discountRoot = await this.prisma.category.findUnique({
      where: { slug: DISCOUNT_ROOT_SLUG },
      select: { id: true },
    });
    // Discounts are only ever tagged with one of the root's children, but
    // the root itself is included for symmetry with the list endpoint's
    // parentCategoryId filter. With no such category seeded, every ad counts
    // as a plain آگهی and the تخفیف‌یاب counters stay at zero.
    const isDiscount = discountRoot
      ? {
          category: {
            OR: [{ id: discountRoot.id }, { parentId: discountRoot.id }],
          },
        }
      : null;
    const notDiscount = isDiscount ? { NOT: isDiscount } : {};

    const [
      totalUsers,
      totalAdmins,
      pendingAdvertisements,
      pendingDiscounts,
      pendingStores,
      pendingJobs,
      pendingReports,
      totalAdvertisements,
      totalDiscounts,
      totalStores,
      totalJobs,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({
        where: { role: { in: [Role.ADMIN, Role.SUPER_ADMIN] } },
      }),
      this.prisma.advertisement.count({
        where: { approvalStatus: ApprovalStatus.PENDING, ...notDiscount },
      }),
      isDiscount
        ? this.prisma.advertisement.count({
            where: { approvalStatus: ApprovalStatus.PENDING, ...isDiscount },
          })
        : 0,
      this.prisma.store.count({
        where: { approvalStatus: ApprovalStatus.PENDING },
      }),
      this.prisma.job.count({
        where: { approvalStatus: ApprovalStatus.PENDING },
      }),
      this.prisma.report.count({ where: { status: ReportStatus.PENDING } }),
      this.prisma.advertisement.count({ where: notDiscount }),
      isDiscount ? this.prisma.advertisement.count({ where: isDiscount }) : 0,
      this.prisma.store.count(),
      this.prisma.job.count(),
    ]);

    return {
      users: { total: totalUsers, admins: totalAdmins },
      pendingReview: {
        advertisements: pendingAdvertisements,
        discounts: pendingDiscounts,
        stores: pendingStores,
        jobs: pendingJobs,
        reports: pendingReports,
        total:
          pendingAdvertisements +
          pendingDiscounts +
          pendingStores +
          pendingJobs +
          pendingReports,
      },
      listings: {
        advertisements: totalAdvertisements,
        discounts: totalDiscounts,
        stores: totalStores,
        jobs: totalJobs,
      },
    };
  }
}
