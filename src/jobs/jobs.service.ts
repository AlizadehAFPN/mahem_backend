import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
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
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(userId: string, dto: CreateJobDto) {
    await this.assertCategoryExists(dto.categoryId);
    await this.assertCityExists(dto.cityId);

    // Unlike Advertisement, Job has no real fee gate (see confirmPayment),
    // so the initial expiry window can't wait on a payment confirmation —
    // it's granted immediately, same as a free ad.
    const expiresAt = await this.resolveExtendedExpiresAt(null);

    return this.prisma.job.create({
      data: { ...dto, userId, ...(expiresAt ? { expiresAt } : {}) },
      include: listInclude,
    });
  }

  // Extends currentExpiresAt (or now, if null/already past) by the current
  // JobExpirySetting.expiryDays. Absent a configured setting, returns null
  // (no expiresAt granted/extended) so the job never auto-archives (see
  // JobExpiryCron).
  private async resolveExtendedExpiresAt(
    currentExpiresAt: Date | null,
  ): Promise<Date | null> {
    const setting = await this.prisma.jobExpirySetting.findUnique({
      where: { id: 'singleton' },
    });
    if (!setting) {
      return null;
    }
    const base =
      currentExpiresAt && currentExpiresAt > new Date()
        ? currentExpiresAt
        : new Date();
    const expiresAt = new Date(base);
    expiresAt.setDate(expiresAt.getDate() + setting.expiryDays);
    return expiresAt;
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
    } else {
      // Record one row per public view — powers the admin analytics report.
      // Mirrors AdvertisementView; viewerId null for anonymous; best-effort.
      await this.prisma.jobView
        .create({ data: { jobId: id, viewerId: currentUser?.id } })
        .catch((err) =>
          this.logger.warn(
            `failed to record JobView for ${id}: ${(err as Error).message}`,
          ),
        );
    }

    return job;
  }

  async update(userId: string, role: Role, id: string, dto: UpdateJobDto) {
    const job = await this.assertOwnership(userId, role, id);
    this.assertNotRejected(job.approvalStatus, role);
    this.assertNotArchivedStatusChange(job.status, dto, role);

    if (dto.categoryId) {
      await this.assertCategoryExists(dto.categoryId);
    }
    if (dto.cityId) {
      await this.assertCityExists(dto.cityId);
    }

    const touchesContent = CONTENT_FIELDS.some(
      (field) => dto[field] !== undefined,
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

  // The owner's "تمدید" action: flags the job posting as awaiting a new
  // manual bank-transfer confirmation (see PaymentStatus doc comment) —
  // mirrors StoresService.renew(). Does not touch expiresAt/status; those
  // only change once an admin actually confirms the payment.
  async renew(userId: string, role: Role, id: string) {
    const job = await this.assertOwnership(userId, role, id);
    if (job.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new ForbiddenException(
        'فقط آگهی‌های استخدام تاییدشده قابل تمدید هستند',
      );
    }
    return this.prisma.job.update({
      where: { id },
      data: { paymentStatus: PaymentStatus.PENDING },
      include: listInclude,
    });
  }

  // Admin: lists jobs across all owners/approval statuses.
  async adminFindAll(query: AdminFindJobsDto) {
    return this.paginate(
      {
        ...this.buildWhere(query),
        ...(query.approvalStatus
          ? { approvalStatus: query.approvalStatus }
          : {}),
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

  // The initial expiresAt is granted unconditionally at creation (see
  // create()), not gated behind this button — unlike Advertisement/Store, a
  // Job has no real fee gate, so an admin might click "confirm payment"
  // here purely for bookkeeping without it corresponding to a renew()
  // request. Only extend expiresAt from the second confirmation onward
  // (paymentConfirmedAt already set means this isn't the first) — otherwise
  // a routine first click would silently grant a bonus extension on top of
  // the creation-time grant.
  async confirmPayment(adminId: string, id: string) {
    const existing = await this.prisma.job.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Job not found');
    }

    const isRenewal = existing.paymentConfirmedAt !== null;
    const expiresAt = isRenewal
      ? await this.resolveExtendedExpiresAt(existing.expiresAt)
      : null;

    const updated = await this.prisma.job.update({
      where: { id },
      data: {
        paymentStatus: PaymentStatus.PAID,
        paymentConfirmedAt: new Date(),
        paymentConfirmedById: adminId,
        ...(expiresAt ? { expiresAt } : {}),
        ...(existing.status === ListingStatus.ARCHIVED
          ? { status: ListingStatus.ACTIVE }
          : {}),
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
              ...(query.minSalary !== undefined
                ? { gte: query.minSalary }
                : {}),
              ...(query.maxSalary !== undefined
                ? { lte: query.maxSalary }
                : {}),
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

  // A rejected job posting can no longer be edited/resubmitted by its owner
  // — the only way forward is deleting it and posting a new one. Admins are
  // exempt since they edit from the moderation panel, not to resubmit.
  private assertNotRejected(approvalStatus: ApprovalStatus, role: Role) {
    if (approvalStatus === ApprovalStatus.REJECTED && !isAdminRole(role)) {
      throw new ForbiddenException(
        'آگهی استخدام رد شده را نمی‌توان ویرایش کرد؛ لطفاً آن را حذف کرده و آگهی جدید ثبت کنید',
      );
    }
  }

  // An owner can never set status: ARCHIVED directly (see UpdateJobDto's
  // OWNER_SETTABLE_STATUSES), but without this guard they could send
  // status: 'ACTIVE' on an already-archived job and bypass the whole
  // expiry/renewal system for free. Reactivating an archived job may only
  // happen through renew() + an admin's confirmPayment.
  private assertNotArchivedStatusChange(
    status: ListingStatus,
    dto: { status?: ListingStatus },
    role: Role,
  ) {
    if (
      status === ListingStatus.ARCHIVED &&
      dto.status !== undefined &&
      !isAdminRole(role)
    ) {
      throw new ForbiddenException(
        'آگهی استخدام آرشیوشده فقط با تمدید و تایید پرداخت مجدداً فعال می‌شود',
      );
    }
  }

  private async assertCategoryExists(categoryId: string) {
    const category = await this.prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (!category) {
      throw new BadRequestException(
        'categoryId does not reference an existing category',
      );
    }
  }

  private async assertCityExists(cityId: string) {
    const city = await this.prisma.city.findUnique({ where: { id: cityId } });
    if (!city) {
      throw new BadRequestException(
        'cityId does not reference an existing city',
      );
    }
  }
}
