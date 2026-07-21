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
import { AdminFindStoreOffersDto } from './dto/admin-find-store-offers.dto';
import { CreateStoreOfferDto } from './dto/create-store-offer.dto';
import { FindStoreOffersDto } from './dto/find-store-offers.dto';
import { UpdateStoreOfferDto } from './dto/update-store-offer.dto';

const listInclude = {
  store: { select: { id: true, name: true, userId: true } },
  city: true,
  user: { select: { id: true, username: true } },
} satisfies Prisma.StoreOfferInclude;

const CONTENT_FIELDS = [
  'title',
  'description',
  'discountPercent',
  'originalPrice',
  'images',
  'cityId',
] as const;

@Injectable()
export class StoreOffersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(userId: string, storeId: string, dto: CreateStoreOfferDto) {
    await this.assertStoreOwnership(userId, storeId);
    await this.assertCityExists(dto.cityId);

    return this.prisma.storeOffer.create({
      data: { ...dto, storeId, userId },
      include: listInclude,
    });
  }

  async findAllForStore(storeId: string, query: FindStoreOffersDto) {
    return this.paginate(
      {
        ...this.buildWhere(query),
        storeId,
        status: ListingStatus.ACTIVE,
        approvalStatus: ApprovalStatus.APPROVED,
        paymentStatus: PaymentStatus.PAID,
      },
      query,
    );
  }

  async findMine(userId: string, query: FindStoreOffersDto) {
    return this.paginate({ ...this.buildWhere(query), userId }, query);
  }

  async findOne(id: string, currentUser?: AuthenticatedUser) {
    const offer = await this.prisma.storeOffer.findUnique({
      where: { id },
      include: listInclude,
    });
    if (!offer) {
      throw new NotFoundException('Store offer not found');
    }

    const isVisible =
      offer.approvalStatus === ApprovalStatus.APPROVED &&
      offer.paymentStatus === PaymentStatus.PAID;
    if (!isVisible) {
      const isOwner = currentUser?.id === offer.userId;
      const isAdmin = currentUser && isAdminRole(currentUser.role);
      if (!isOwner && !isAdmin) {
        throw new NotFoundException('Store offer not found');
      }
    }

    return offer;
  }

  async update(userId: string, role: Role, id: string, dto: UpdateStoreOfferDto) {
    const offer = await this.assertOwnership(userId, role, id);

    if (dto.cityId) {
      await this.assertCityExists(dto.cityId);
    }

    const touchesContent = CONTENT_FIELDS.some(field => dto[field] !== undefined);
    const needsReReview = touchesContent && !isAdminRole(role);

    return this.prisma.storeOffer.update({
      where: { id: offer.id },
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
    const offer = await this.assertOwnership(userId, role, id);
    await this.prisma.storeOffer.delete({ where: { id: offer.id } });
  }

  // Admin: lists offers across all stores/approval statuses.
  async adminFindAll(query: AdminFindStoreOffersDto) {
    return this.paginate(
      {
        ...this.buildWhere(query),
        ...(query.approvalStatus ? { approvalStatus: query.approvalStatus } : {}),
      },
      query,
    );
  }

  async approve(reviewerId: string, id: string) {
    const offer = await this.assertExists(id);
    const updated = await this.prisma.storeOffer.update({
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
      userId: offer.userId,
      type: NotificationType.STORE_OFFER_APPROVED,
      title: 'آگهی تخفیف شما تایید شد',
      body: `آگهی تخفیف «${offer.title}» تایید و منتشر شد.`,
      entityType: 'StoreOffer',
      entityId: offer.id,
    });

    return updated;
  }

  async reject(reviewerId: string, id: string, reason: string) {
    const offer = await this.assertExists(id);
    const updated = await this.prisma.storeOffer.update({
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
      userId: offer.userId,
      type: NotificationType.STORE_OFFER_REJECTED,
      title: 'آگهی تخفیف شما رد شد',
      body: `آگهی تخفیف «${offer.title}» رد شد: ${reason}`,
      entityType: 'StoreOffer',
      entityId: offer.id,
    });

    return updated;
  }

  async confirmPayment(adminId: string, id: string) {
    const offer = await this.assertExists(id);
    const updated = await this.prisma.storeOffer.update({
      where: { id },
      data: {
        paymentStatus: PaymentStatus.PAID,
        paymentConfirmedAt: new Date(),
        paymentConfirmedById: adminId,
      },
      include: listInclude,
    });

    await this.notificationsService.create({
      userId: offer.userId,
      type: NotificationType.PAYMENT_CONFIRMED,
      title: 'پرداخت شما تایید شد',
      body: `پرداخت آگهی تخفیف «${offer.title}» تایید شد.`,
      entityType: 'StoreOffer',
      entityId: offer.id,
    });

    return updated;
  }

  private async assertExists(id: string) {
    const offer = await this.prisma.storeOffer.findUnique({ where: { id } });
    if (!offer) {
      throw new NotFoundException('Store offer not found');
    }
    return offer;
  }

  private async paginate(
    where: Prisma.StoreOfferWhereInput,
    { page = 1, limit = 20 }: FindStoreOffersDto,
  ) {
    const [items, total] = await Promise.all([
      this.prisma.storeOffer.findMany({
        where,
        include: listInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.storeOffer.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  private buildWhere(query: FindStoreOffersDto): Prisma.StoreOfferWhereInput {
    return {
      ...(query.cityId ? { cityId: query.cityId } : {}),
      ...(query.status ? { status: query.status } : {}),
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
    const offer = await this.prisma.storeOffer.findUnique({ where: { id } });
    if (!offer) {
      throw new NotFoundException('Store offer not found');
    }
    if (offer.userId !== userId && !isAdminRole(role)) {
      throw new ForbiddenException('You do not own this store offer');
    }
    return offer;
  }

  private async assertStoreOwnership(userId: string, storeId: string) {
    const store = await this.prisma.store.findUnique({ where: { id: storeId } });
    if (!store) {
      throw new NotFoundException('Store not found');
    }
    if (store.userId !== userId) {
      throw new ForbiddenException('You do not own this store');
    }
  }

  private async assertCityExists(cityId: string) {
    const city = await this.prisma.city.findUnique({ where: { id: cityId } });
    if (!city) {
      throw new BadRequestException('cityId does not reference an existing city');
    }
  }
}
