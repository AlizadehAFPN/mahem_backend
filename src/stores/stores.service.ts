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
import { AdminFindStoresDto } from './dto/admin-find-stores.dto';
import { CreateStoreDto } from './dto/create-store.dto';
import { FindStoresDto } from './dto/find-stores.dto';
import { UpdateStoreDto } from './dto/update-store.dto';

const listInclude = {
  category: true,
  city: true,
  user: { select: { id: true, username: true, mobile: true } },
} satisfies Prisma.StoreInclude;

// Store detail (findOne) additionally carries how many discount ads are posted
// under the storefront: the admin panel shows it, and its delete confirmation
// warns about that exact number since deleting a store deletes those ads too
// (see remove()).
const detailInclude = {
  ...listInclude,
  _count: { select: { advertisements: true } },
} satisfies Prisma.StoreInclude;

const CONTENT_FIELDS = [
  'name',
  'description',
  'address',
  'phone',
  'images',
  'categoryId',
  'cityId',
] as const;

@Injectable()
export class StoresService {
  private readonly logger = new Logger(StoresService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(userId: string, dto: CreateStoreDto) {
    await this.assertCategoryExists(dto.categoryId);
    await this.assertCityExists(dto.cityId);

    return this.prisma.store.create({
      data: { ...dto, userId },
      include: listInclude,
    });
  }

  async findAll(query: FindStoresDto) {
    return this.paginate(
      {
        ...this.buildWhere(query),
        status: ListingStatus.ACTIVE,
        approvalStatus: ApprovalStatus.APPROVED,
        paymentStatus: PaymentStatus.PAID,
      },
      query,
    );
  }

  async findMine(userId: string, query: FindStoresDto) {
    return this.paginate({ ...this.buildWhere(query), userId }, query);
  }

  async findOne(id: string, currentUser?: AuthenticatedUser) {
    const store = await this.prisma.store.findUnique({
      where: { id },
      include: detailInclude,
    });
    if (!store) {
      throw new NotFoundException('Store not found');
    }

    if (store.approvalStatus !== ApprovalStatus.APPROVED) {
      const isOwner = currentUser?.id === store.userId;
      const isAdmin = currentUser && isAdminRole(currentUser.role);
      if (!isOwner && !isAdmin) {
        throw new NotFoundException('Store not found');
      }
    } else {
      // Record one row per public view — powers the admin analytics report
      // (daily/weekly/monthly views per city). Mirrors AdvertisementView:
      // viewerId is null for anonymous views; best-effort, never blocks the
      // read.
      await this.prisma.storeView
        .create({ data: { storeId: id, viewerId: currentUser?.id } })
        .catch((err) =>
          this.logger.warn(
            `failed to record StoreView for ${id}: ${(err as Error).message}`,
          ),
        );
    }

    return store;
  }

  async update(userId: string, role: Role, id: string, dto: UpdateStoreDto) {
    const store = await this.assertOwnership(userId, role, id);
    this.assertNotRejected(store.approvalStatus, role);
    this.assertNotArchivedStatusChange(store.status, dto, role);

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

    return this.prisma.store.update({
      where: { id: store.id },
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

  // Deleting a storefront takes its whole catalogue with it: every discount
  // ad posted under it (Advertisement.storeId) is deleted too. Those ads only
  // exist because the store's subscription waived their posting fee, so
  // leaving them behind would keep unpaid ads alive in the تخفیف‌یاب feed
  // with no storefront to reach them from.
  //
  // The schema relation is onDelete: SetNull (an ad is perfectly valid
  // without a store, e.g. a discount posted before the owner registered a
  // storefront), so this cascade is explicit rather than a DB-level one —
  // and runs in a transaction so we never end up having deleted the ads but
  // not the store.
  async remove(userId: string, role: Role, id: string) {
    const store = await this.assertOwnership(userId, role, id);
    const deletedAds = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.advertisement.deleteMany({
        where: { storeId: store.id },
      });
      await tx.store.delete({ where: { id: store.id } });
      return count;
    });
    this.logger.log(
      `store ${store.id} deleted along with ${deletedAds} advertisement(s)`,
    );
  }

  // Admin: lists stores across all owners/approval statuses.
  async adminFindAll(query: AdminFindStoresDto) {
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
    const updated = await this.prisma.store.update({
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
      type: NotificationType.STORE_APPROVED,
      title: 'فروشگاه شما تایید شد',
      body: `فروشگاه «${updated.name}» تایید و منتشر شد.`,
      entityType: 'Store',
      entityId: updated.id,
    });

    return updated;
  }

  async reject(reviewerId: string, id: string, reason: string) {
    await this.assertExists(id);
    const updated = await this.prisma.store.update({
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
      type: NotificationType.STORE_REJECTED,
      title: 'فروشگاه شما رد شد',
      body: `فروشگاه «${updated.name}» رد شد: ${reason}`,
      entityType: 'Store',
      entityId: updated.id,
    });

    return updated;
  }

  // Confirms the current pending payment (initial subscription or a later
  // renewal) and pushes subscriptionExpiresAt out by StoreExpirySetting.
  // expiryDays from whichever is later: today, or the store's current
  // expiry (so renewing early stacks on top of remaining time instead of
  // shortening it). Absent a configured setting, subscriptionExpiresAt is
  // left untouched (mirrors AdvertisementsService's un-configured case).
  // Also reactivates the store if it had auto-archived.
  async confirmPayment(adminId: string, id: string) {
    const store = await this.prisma.store.findUnique({ where: { id } });
    if (!store) {
      throw new NotFoundException('Store not found');
    }

    const setting = await this.prisma.storeExpirySetting.findUnique({
      where: { id: 'singleton' },
    });
    let subscriptionExpiresAt: Date | undefined;
    if (setting) {
      const base =
        store.subscriptionExpiresAt &&
        store.subscriptionExpiresAt > new Date()
          ? store.subscriptionExpiresAt
          : new Date();
      subscriptionExpiresAt = new Date(base);
      subscriptionExpiresAt.setDate(
        subscriptionExpiresAt.getDate() + setting.expiryDays,
      );
    }

    const updated = await this.prisma.store.update({
      where: { id },
      data: {
        paymentStatus: PaymentStatus.PAID,
        paymentConfirmedAt: new Date(),
        paymentConfirmedById: adminId,
        ...(subscriptionExpiresAt ? { subscriptionExpiresAt } : {}),
        ...(store.status === ListingStatus.ARCHIVED
          ? { status: ListingStatus.ACTIVE }
          : {}),
      },
      include: listInclude,
    });

    await this.notificationsService.create({
      userId: updated.userId,
      type: NotificationType.PAYMENT_CONFIRMED,
      title: 'پرداخت شما تایید شد',
      body: `پرداخت فروشگاه «${updated.name}» تایید شد.`,
      entityType: 'Store',
      entityId: updated.id,
    });

    return updated;
  }

  // The owner's "تمدید فروشگاه" action: flags the store as awaiting a new
  // manual bank-transfer confirmation (see PaymentStatus doc comment). Does
  // not touch approvalStatus/subscriptionExpiresAt — those only change once
  // an admin actually confirms the payment.
  async renew(userId: string, role: Role, id: string) {
    const store = await this.assertOwnership(userId, role, id);
    if (store.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new ForbiddenException('فقط فروشگاه‌های تاییدشده قابل تمدید هستند');
    }
    return this.prisma.store.update({
      where: { id },
      data: { paymentStatus: PaymentStatus.PENDING },
      include: listInclude,
    });
  }

  private async assertExists(id: string) {
    const exists = await this.prisma.store.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) {
      throw new NotFoundException('Store not found');
    }
  }

  private async paginate(
    where: Prisma.StoreWhereInput,
    { page = 1, limit = 20 }: FindStoresDto,
  ) {
    const [items, total] = await Promise.all([
      this.prisma.store.findMany({
        where,
        include: listInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.store.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  private buildWhere(query: FindStoresDto): Prisma.StoreWhereInput {
    return {
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.cityId ? { cityId: query.cityId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
  }

  private async assertOwnership(userId: string, role: Role, id: string) {
    const store = await this.prisma.store.findUnique({ where: { id } });
    if (!store) {
      throw new NotFoundException('Store not found');
    }
    if (store.userId !== userId && !isAdminRole(role)) {
      throw new ForbiddenException('You do not own this store');
    }
    return store;
  }

  // A rejected store can no longer be edited/resubmitted by its owner — the
  // only way forward is deleting it and registering a new one. Admins are
  // exempt since they edit from the moderation panel, not to resubmit.
  private assertNotRejected(approvalStatus: ApprovalStatus, role: Role) {
    if (approvalStatus === ApprovalStatus.REJECTED && !isAdminRole(role)) {
      throw new ForbiddenException(
        'فروشگاه رد شده را نمی‌توان ویرایش کرد؛ لطفاً آن را حذف کرده و فروشگاه جدید ثبت کنید',
      );
    }
  }

  // An owner can never set status: ARCHIVED directly (see
  // UpdateStoreDto's OWNER_SETTABLE_STATUSES), but without this guard they
  // could send status: 'ACTIVE' on an already-archived store and bypass the
  // whole subscription-expiry/renewal system for free. Reactivating an
  // archived store may only happen through renew() + an admin's
  // confirmPayment.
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
        'فروشگاه آرشیوشده فقط با تمدید و تایید پرداخت مجدداً فعال می‌شود',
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
