import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isAdminRole } from '../auth/auth.util';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import {
  ApprovalStatus,
  ListingStatus,
  NotificationType,
  PaymentStatus,
  Prisma,
  Role,
} from '../generated/prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { AdminFindJobsDto } from './dto/admin-find-jobs.dto';
import { CreateJobDto } from './dto/create-job.dto';
import { FindJobsDto } from './dto/find-jobs.dto';
import { UpdateJobDto } from './dto/update-job.dto';

const listInclude = {
  category: true,
  city: true,
  user: { select: { id: true, username: true, mobile: true } },
} satisfies Prisma.JobInclude;

const CONTENT_FIELDS = [
  'title',
  'description',
  'salary',
  'categoryId',
  'cityId',
] as const;

@Injectable()
export class JobsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(userId: string, dto: CreateJobDto) {
    await this.assertCategoryExists(dto.categoryId);
    await this.assertCityExists(dto.cityId);

    return this.prisma.job.create({
      data: { ...dto, userId },
      include: listInclude,
    });
  }

  // Public visibility only requires admin approval — unlike stores/store
  // offers, job listings aren't gated behind a separate payment
  // confirmation (paymentStatus is still tracked and admin-confirmable for
  // bookkeeping, it just no longer blocks a listing from showing up).
  async findAll(query: FindJobsDto) {
    return this.paginate(
      {
        ...this.buildWhere(query),
        status: ListingStatus.ACTIVE,
        approvalStatus: ApprovalStatus.APPROVED,
      },
      query,
    );
  }

  async findMine(userId: string, query: FindJobsDto) {
    return this.paginate({ ...this.buildWhere(query), userId }, query);
  }

  async findOne(id: string, currentUser?: AuthenticatedUser) {
    const job = await this.prisma.job.findUnique({
      where: { id },
      include: listInclude,
    });
    if (!job) {
      throw new NotFoundException('Job not found');
    }

    if (job.approvalStatus !== ApprovalStatus.APPROVED) {
      const isOwner = currentUser?.id === job.userId;
      const isAdmin = currentUser && isAdminRole(currentUser.role);
      if (!isOwner && !isAdmin) {
        throw new NotFoundException('Job not found');
      }
    }

    return job;
  }

  async update(userId: string, role: Role, id: string, dto: UpdateJobDto) {
    const job = await this.assertOwnership(userId, role, id);

    if (dto.categoryId) {
      await this.assertCategoryExists(dto.categoryId);
    }
    if (dto.cityId) {
      await this.assertCityExists(dto.cityId);
    }

    const touchesContent = CONTENT_FIELDS.some(
      field => dto[field] !== undefined,
    );
    const needsReReview = touchesContent && !isAdminRole(role);

    return this.prisma.job.update({
      where: { id: job.id },
      data: {
        ...dto,
        ...(needsReReview
          ? {
              approvalStatus: ApprovalStatus.PENDING,
              rejectionReason: null,
              reviewedAt: null,
              reviewedById: null,
            }
          : {}),
      },
      include: listInclude,
    });
  }

  async remove(userId: string, role: Role, id: string) {
    const job = await this.assertOwnership(userId, role, id);
    await this.prisma.job.delete({ where: { id: job.id } });
  }

  // Admin: lists jobs across all owners/approval statuses.
  async adminFindAll(query: AdminFindJobsDto) {
    return this.paginate(
      {
        ...this.buildWhere(query),
        ...(query.approvalStatus ? { approvalStatus: query.approvalStatus } : {}),
      },
      query,
    );
  }

  async approve(reviewerId: string, id: string) {
    await this.assertExists(id);
    const updated = await this.prisma.job.update({
      where: { id },
      data: {
        approvalStatus: ApprovalStatus.APPROVED,
        reviewedAt: new Date(),
        reviewedById: reviewerId,
        rejectionReason: null,
      },
      include: listInclude,
    });

    await this.notificationsService.create({
      userId: updated.userId,
      type: NotificationType.JOB_APPROVED,
      title: 'آگهی استخدام شما تایید شد',
      body: `آگهی «${updated.title}» تایید و منتشر شد.`,
      entityType: 'Job',
      entityId: updated.id,
    });

    return updated;
  }

  async reject(reviewerId: string, id: string, reason: string) {
    await this.assertExists(id);
    const updated = await this.prisma.job.update({
      where: { id },
      data: {
        approvalStatus: ApprovalStatus.REJECTED,
        reviewedAt: new Date(),
        reviewedById: reviewerId,
        rejectionReason: reason,
      },
      include: listInclude,
    });

    await this.notificationsService.create({
      userId: updated.userId,
      type: NotificationType.JOB_REJECTED,
      title: 'آگهی استخدام شما رد شد',
      body: `آگهی «${updated.title}» رد شد: ${reason}`,
      entityType: 'Job',
      entityId: updated.id,
    });

    return updated;
  }

  async confirmPayment(adminId: string, id: string) {
    await this.assertExists(id);
    const updated = await this.prisma.job.update({
      where: { id },
      data: {
        paymentStatus: PaymentStatus.PAID,
        paymentConfirmedAt: new Date(),
        paymentConfirmedById: adminId,
      },
      include: listInclude,
    });

    await this.notificationsService.create({
      userId: updated.userId,
      type: NotificationType.PAYMENT_CONFIRMED,
      title: 'پرداخت شما تایید شد',
      body: `پرداخت آگهی استخدام «${updated.title}» تایید شد.`,
      entityType: 'Job',
      entityId: updated.id,
    });

    return updated;
  }

  private async assertExists(id: string) {
    const exists = await this.prisma.job.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) {
      throw new NotFoundException('Job not found');
    }
  }

  private async paginate(
    where: Prisma.JobWhereInput,
    { page = 1, limit = 20 }: FindJobsDto,
  ) {
    const [items, total] = await Promise.all([
      this.prisma.job.findMany({
        where,
        include: listInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.job.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  private buildWhere(query: FindJobsDto): Prisma.JobWhereInput {
    return {
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.cityId ? { cityId: query.cityId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.minSalary !== undefined || query.maxSalary !== undefined
        ? {
            salary: {
              ...(query.minSalary !== undefined ? { gte: query.minSalary } : {}),
              ...(query.maxSalary !== undefined ? { lte: query.maxSalary } : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
  }

  private async assertOwnership(userId: string, role: Role, id: string) {
    const job = await this.prisma.job.findUnique({ where: { id } });
    if (!job) {
      throw new NotFoundException('Job not found');
    }
    if (job.userId !== userId && !isAdminRole(role)) {
      throw new ForbiddenException('You do not own this job posting');
    }
    return job;
  }

  private async assertCategoryExists(categoryId: string) {
    const category = await this.prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (!category) {
      throw new BadRequestException('categoryId does not reference an existing category');
    }
  }

  private async assertCityExists(cityId: string) {
    const city = await this.prisma.city.findUnique({ where: { id: cityId } });
    if (!city) {
      throw new BadRequestException('cityId does not reference an existing city');
    }
  }
}
