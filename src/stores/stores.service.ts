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
import { AdminFindStoresDto } from './dto/admin-find-stores.dto';
import { CreateStoreDto } from './dto/create-store.dto';
import { FindStoresDto } from './dto/find-stores.dto';
import { UpdateStoreDto } from './dto/update-store.dto';

const listInclude = {
  category: true,
  city: true,
  user: { select: { id: true, username: true, mobile: true } },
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
      include: listInclude,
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
    }

    return store;
  }

  async update(userId: string, role: Role, id: string, dto: UpdateStoreDto) {
    const store = await this.assertOwnership(userId, role, id);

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

  async remove(userId: string, role: Role, id: string) {
    const store = await this.assertOwnership(userId, role, id);
    await this.prisma.store.delete({ where: { id: store.id } });
  }

  // Admin: lists stores across all owners/approval statuses.
  async adminFindAll(query: AdminFindStoresDto) {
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
  // renewal) and pushes subscriptionExpiresAt 30 days out from whichever is
  // later: today, or the store's current expiry (so renewing early stacks
  // on top of remaining time instead of shortening it).
  async confirmPayment(adminId: string, id: string) {
    const store = await this.prisma.store.findUnique({ where: { id } });
    if (!store) {
      throw new NotFoundException('Store not found');
    }
    const base =
      store.subscriptionExpiresAt && store.subscriptionExpiresAt > new Date()
        ? store.subscriptionExpiresAt
        : new Date();
    const subscriptionExpiresAt = new Date(
      base.getTime() + 30 * 24 * 60 * 60 * 1000,
    );

    const updated = await this.prisma.store.update({
      where: { id },
      data: {
        paymentStatus: PaymentStatus.PAID,
        paymentConfirmedAt: new Date(),
        paymentConfirmedById: adminId,
        subscriptionExpiresAt,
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
    await this.assertOwnership(userId, role, id);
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
