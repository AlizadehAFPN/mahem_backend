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
  Sex,
} from '../generated/prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../push/push.service';
import { AdminFindAdvertisementsDto } from './dto/admin-find-advertisements.dto';
import { CreateAdvertisementDto } from './dto/create-advertisement.dto';
import {
  AdvertisementSort,
  FindAdvertisementsDto,
} from './dto/find-advertisements.dto';
import { UpdateAdvertisementDto } from './dto/update-advertisement.dto';

const listInclude = {
  category: true,
  city: true,
  user: { select: { id: true, username: true, mobile: true, avatar: true } },
  store: { select: { id: true, name: true, logo: true } },
} satisfies Prisma.AdvertisementInclude;

// Great-circle distance in kilometers between two lat/lng points. Used for
// the "near me" discount feed — Prisma exposes no geo operators, so distance
// filtering/ordering is done in-memory over the (city/category-scoped, hence
// small) candidate set rather than in SQL.
function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Editing any of these fields means the listing needs re-review before it
// goes public again; toggling only `status` (e.g. marking sold) does not.
const CONTENT_FIELDS = [
  'title',
  'description',
  'price',
  'images',
  'categoryId',
  'cityId',
] as const;

@Injectable()
export class AdvertisementsService {
  private readonly logger = new Logger(AdvertisementsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly pushService: PushService,
  ) {}

  async create(userId: string, dto: CreateAdvertisementDto) {
    await this.assertCategoryExists(dto.categoryId);
    await this.assertCityExists(dto.cityId);
    if (dto.storeId) {
      await this.assertStoreOwnership(userId, dto.storeId);
    }

    const adFeeToman = await this.resolveAdFeeToman(dto.categoryId);

    return this.prisma.advertisement.create({
      data: {
        ...dto,
        userId,
        ...(adFeeToman && adFeeToman > 0
          ? { paymentStatus: PaymentStatus.PENDING }
          : {}),
      },
      include: listInclude,
    });
  }

  async findAll(query: FindAdvertisementsDto) {
    return this.paginate(
      {
        ...this.buildWhere(query),
        status: ListingStatus.ACTIVE,
        approvalStatus: ApprovalStatus.APPROVED,
        // Fee-required ads (see Category.adFeeToman) stay hidden from the
        // public feed until an admin confirms the manual payment — `not`
        // (rather than a plain equality/OR-null check) is null-safe in
        // Prisma, so this still matches the vast majority of ads whose
        // paymentStatus is null (no fee required).
        paymentStatus: { not: PaymentStatus.PENDING },
      },
      query,
    );
  }

  async findMine(userId: string, query: FindAdvertisementsDto) {
    return this.paginate({ ...this.buildWhere(query), userId }, query);
  }

  async findOne(id: string, currentUser?: AuthenticatedUser) {
    const advertisement = await this.prisma.advertisement.findUnique({
      where: { id },
      include: listInclude,
    });
    if (!advertisement) {
      throw new NotFoundException('Advertisement not found');
    }

    let result: typeof advertisement;
    if (advertisement.approvalStatus !== ApprovalStatus.APPROVED) {
      const isOwner = currentUser?.id === advertisement.userId;
      const isAdmin = currentUser && isAdminRole(currentUser.role);
      if (!isOwner && !isAdmin) {
        throw new NotFoundException('Advertisement not found');
      }
      result = advertisement;
    } else {
      result = await this.prisma.advertisement.update({
        where: { id },
        data: { viewsCount: { increment: 1 } },
        include: listInclude,
      });
      // Powers the owner-only "تراز بازدید" stats screen (getViewStats) —
      // same call site/condition as the viewsCount increment above, just
      // also keeping a per-view row (date + optional viewer) instead of
      // only a running total. Anonymous views (currentUser undefined) still
      // get a row with viewerId null — best-effort, never blocks the read.
      await this.prisma.advertisementView
        .create({ data: { advertisementId: id, viewerId: currentUser?.id } })
        .catch(err =>
          this.logger.warn(
            `failed to record AdvertisementView for ${id}: ${(err as Error).message}`,
          ),
        );
    }

    // Surface the signed-in user's own moon rating so the detail screen can
    // pre-fill the rating selector.
    const myRating = currentUser
      ? (
          await this.prisma.rating.findUnique({
            where: {
              userId_advertisementId: {
                userId: currentUser.id,
                advertisementId: id,
              },
            },
            select: { value: true },
          })
        )?.value ?? null
      : null;

    return { ...result, myRating };
  }

  // Upserts the current user's moon rating (1..5) for an advertisement and
  // recomputes the denormalized ratingAvg/ratingCount in the same transaction.
  async rate(userId: string, advertisementId: string, value: number) {
    await this.assertExists(advertisementId);

    return this.prisma.$transaction(async tx => {
      await tx.rating.upsert({
        where: { userId_advertisementId: { userId, advertisementId } },
        create: { userId, advertisementId, value },
        update: { value },
      });
      const agg = await tx.rating.aggregate({
        where: { advertisementId },
        _avg: { value: true },
        _count: { value: true },
      });
      const updated = await tx.advertisement.update({
        where: { id: advertisementId },
        data: {
          ratingAvg: agg._avg.value ?? 0,
          ratingCount: agg._count.value,
        },
        include: listInclude,
      });
      return { ...updated, myRating: value };
    });
  }

  async update(
    userId: string,
    role: Role,
    id: string,
    dto: UpdateAdvertisementDto,
  ) {
    const advertisement = await this.assertOwnership(userId, role, id);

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

    return this.prisma.advertisement.update({
      where: { id: advertisement.id },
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
    const advertisement = await this.assertOwnership(userId, role, id);
    await this.prisma.advertisement.delete({ where: { id: advertisement.id } });
  }

  // Admin: lists advertisements across all owners/approval statuses.
  async adminFindAll(query: AdminFindAdvertisementsDto) {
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
    const updated = await this.prisma.advertisement.update({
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
      type: NotificationType.ADVERTISEMENT_APPROVED,
      title: 'آگهی شما تایید شد',
      body: `آگهی «${updated.title}» تایید و منتشر شد.`,
      entityType: 'Advertisement',
      entityId: updated.id,
    });

    // Fire nearby-discount push alerts, but never let a push failure break
    // approval — it's best-effort and only relevant to تخفیف‌یاب ads.
    await this.notifyNearbyDiscountSubscribers(updated).catch(err =>
      this.logger.warn(
        `nearby-discount push failed for ${updated.id}: ${(err as Error).message}`,
      ),
    );

    return updated;
  }

  // On approval of a discount ad with coordinates, push to every user who (a)
  // opted into alerts for this ad's category, (b) has a known device location
  // within their alert radius of the ad, and (c) has at least one registered
  // device token — excluding the ad's own owner. Dead tokens FCM rejects are
  // pruned. Users only ever subscribe to تخفیف‌یاب subcategories (the toggle
  // list), so a plain category match is sufficient here.
  private async notifyNearbyDiscountSubscribers(ad: {
    id: string;
    title: string;
    userId: string;
    categoryId: string;
    lat: number | null;
    lng: number | null;
  }) {
    if (ad.lat == null || ad.lng == null) {
      return;
    }

    const prefs = await this.prisma.discountAlertPreference.findMany({
      where: { categoryId: ad.categoryId },
      include: {
        user: {
          select: {
            id: true,
            lastLat: true,
            lastLng: true,
            alertRadiusKm: true,
            deviceTokens: { select: { token: true } },
          },
        },
      },
    });

    const tokens = new Set<string>();
    for (const pref of prefs) {
      const u = pref.user;
      if (u.id === ad.userId || u.lastLat == null || u.lastLng == null) {
        continue;
      }
      const distance = haversineKm(u.lastLat, u.lastLng, ad.lat, ad.lng);
      if (distance <= u.alertRadiusKm) {
        u.deviceTokens.forEach(t => tokens.add(t.token));
      }
    }

    if (tokens.size === 0) {
      return;
    }

    const result = await this.pushService.sendToTokens([...tokens], {
      title: 'تخفیف جدید نزدیک شما',
      body: ad.title,
      data: { type: 'nearby_discount', advertisementId: ad.id },
    });

    if (result.invalidTokens.length > 0) {
      await this.prisma.deviceToken.deleteMany({
        where: { token: { in: result.invalidTokens } },
      });
    }
  }

  async reject(reviewerId: string, id: string, reason: string) {
    await this.assertExists(id);
    const updated = await this.prisma.advertisement.update({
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
      type: NotificationType.ADVERTISEMENT_REJECTED,
      title: 'آگهی شما رد شد',
      body: `آگهی «${updated.title}» رد شد: ${reason}`,
      entityType: 'Advertisement',
      entityId: updated.id,
    });

    return updated;
  }

  // Owner-only view analytics ("تراز بازدید" / "پیش نمایش آگهی من"): a
  // lifetime total (from the pre-existing viewsCount counter, which can run
  // slightly ahead of AdvertisementView since that table only started
  // logging rows once this feature shipped), a day-bucketed trend for the
  // last VIEW_STATS_DAYS days, and a lifetime male/female split. Anonymous
  // views and viewers whose sex is UNKNOWN count toward the total/trend but
  // are excluded from the gender split (nothing to attribute them to).
  private static readonly VIEW_STATS_DAYS = 22;

  async getViewStats(userId: string, role: Role, id: string) {
    await this.assertOwnership(userId, role, id);

    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - (AdvertisementsService.VIEW_STATS_DAYS - 1));

    const [advertisement, recentViews, sexedViews] = await Promise.all([
      this.prisma.advertisement.findUnique({
        where: { id },
        select: { viewsCount: true },
      }),
      this.prisma.advertisementView.findMany({
        where: { advertisementId: id, createdAt: { gte: since } },
        select: { createdAt: true },
      }),
      this.prisma.advertisementView.findMany({
        where: { advertisementId: id, viewerId: { not: null } },
        select: { viewer: { select: { sex: true } } },
      }),
    ]);

    const dayBuckets = new Map<string, number>();
    for (let i = 0; i < AdvertisementsService.VIEW_STATS_DAYS; i++) {
      const day = new Date(since);
      day.setDate(day.getDate() + i);
      dayBuckets.set(day.toISOString().slice(0, 10), 0);
    }
    for (const view of recentViews) {
      const key = view.createdAt.toISOString().slice(0, 10);
      dayBuckets.set(key, (dayBuckets.get(key) ?? 0) + 1);
    }

    let male = 0;
    let female = 0;
    for (const view of sexedViews) {
      if (view.viewer?.sex === Sex.MALE) male += 1;
      else if (view.viewer?.sex === Sex.FEMALE) female += 1;
    }

    return {
      total: advertisement?.viewsCount ?? 0,
      daily: [...dayBuckets.entries()].map(([date, count]) => ({ date, count })),
      genderBreakdown: { male, female },
    };
  }

  // One-off posting fee confirmation (not a subscription, unlike
  // StoresService.confirmPayment) — an admin confirms it after receiving a
  // manual bank transfer, same PENDING/PAID pattern as Store/Job/StoreOffer.
  async confirmPayment(adminId: string, id: string) {
    await this.assertExists(id);
    const updated = await this.prisma.advertisement.update({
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
      body: `پرداخت آگهی «${updated.title}» تایید شد.`,
      entityType: 'Advertisement',
      entityId: updated.id,
    });

    return updated;
  }

  // Categories nest at most 3 levels deep (see CategoriesService), so the
  // root is at most 2 parentId hops up. adFeeToman is only ever set on a
  // root category (e.g. استخدامی/تخفیف‌یاب) — leaf/mid categories never set
  // it directly.
  private async resolveAdFeeToman(categoryId: string): Promise<number | null> {
    const category = await this.prisma.category.findUnique({
      where: { id: categoryId },
      include: { parent: { include: { parent: true } } },
    });
    const root = category?.parent?.parent ?? category?.parent ?? category;
    return root?.adFeeToman ?? null;
  }

  private async assertExists(id: string) {
    const exists = await this.prisma.advertisement.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) {
      throw new NotFoundException('Advertisement not found');
    }
  }

  private async paginate(
    where: Prisma.AdvertisementWhereInput,
    query: FindAdvertisementsDto,
  ) {
    const { page = 1, limit = 20, sort, lat, lng, radiusKm } = query;

    // "Near me" mode: when a center point is supplied, rank every matching
    // ad (that has coordinates) by great-circle distance and, when a radius
    // is given, drop anything beyond it. Each returned item is annotated with
    // `distanceKm` so the feed can show it. Nearest-first always wins here —
    // a distance query and a price/date sort are mutually exclusive intents.
    if (lat != null && lng != null) {
      const candidates = await this.prisma.advertisement.findMany({
        where: { ...where, lat: { not: null }, lng: { not: null } },
        include: listInclude,
      });
      const ranked = candidates
        .map(ad => ({
          ...ad,
          distanceKm: haversineKm(lat, lng, ad.lat as number, ad.lng as number),
        }))
        .filter(ad => radiusKm == null || ad.distanceKm <= radiusKm)
        .sort((a, b) => a.distanceKm - b.distanceKm);

      const total = ranked.length;
      const items = ranked.slice((page - 1) * limit, page * limit);
      return { items, total, page, limit };
    }

    const [items, total] = await Promise.all([
      this.prisma.advertisement.findMany({
        where,
        include: listInclude,
        orderBy: this.buildOrderBy(sort),
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.advertisement.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  private buildOrderBy(
    sort?: AdvertisementSort,
  ): Prisma.AdvertisementOrderByWithRelationInput {
    switch (sort) {
      case AdvertisementSort.PRICE_ASC:
        return { price: 'asc' };
      case AdvertisementSort.PRICE_DESC:
        return { price: 'desc' };
      case AdvertisementSort.OLD:
        return { createdAt: 'asc' };
      case AdvertisementSort.MOST_VIEWED:
        return { viewsCount: 'desc' };
      case AdvertisementSort.NEW:
      default:
        return { createdAt: 'desc' };
    }
  }

  private buildWhere(
    query: FindAdvertisementsDto,
  ): Prisma.AdvertisementWhereInput {
    return {
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.categoryIds && query.categoryIds.length > 0
        ? { categoryId: { in: query.categoryIds } }
        : {}),
      ...(query.parentCategoryId
        ? {
            category: {
              OR: [
                { id: query.parentCategoryId },
                { parentId: query.parentCategoryId },
              ],
            },
          }
        : {}),
      ...(query.excludeParentCategoryId && query.excludeParentCategoryId.length > 0
        ? {
            NOT: {
              category: {
                OR: [
                  { id: { in: query.excludeParentCategoryId } },
                  { parentId: { in: query.excludeParentCategoryId } },
                ],
              },
            },
          }
        : {}),
      ...(query.cityId ? { cityId: query.cityId } : {}),
      ...(query.storeId ? { storeId: query.storeId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.minPrice !== undefined || query.maxPrice !== undefined
        ? {
            price: {
              ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
              ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
            },
          }
        : {}),
      ...(query.onlyImages ? { images: { isEmpty: false } } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(() => {
        const attributeFilters = this.buildAttributeFilters(query);
        return attributeFilters.length > 0 ? { AND: attributeFilters } : {};
      })(),
    };
  }

  // Category-specific fields (rooms, area, رهن/اجاره, product year, mileage,
  // brand, seller type, ...) all live in Advertisement.attributes — a
  // free-form JSON blob with no dedicated columns (see EstateForm/CarForm/
  // CommonForm in the mobile app) — so each becomes its own Prisma JSON
  // path filter here, combined via AND since a single `attributes` JsonFilter
  // object can only target one path at a time.
  private buildAttributeFilters(
    query: FindAdvertisementsDto,
  ): Prisma.AdvertisementWhereInput[] {
    const filters: Prisma.AdvertisementWhereInput[] = [];

    if (query.rooms !== undefined) {
      filters.push({ attributes: { path: ['rooms'], equals: query.rooms } });
    }
    if (query.minArea !== undefined || query.maxArea !== undefined) {
      filters.push({
        attributes: {
          path: ['area'],
          ...(query.minArea !== undefined ? { gte: query.minArea } : {}),
          ...(query.maxArea !== undefined ? { lte: query.maxArea } : {}),
        },
      });
    }
    if (query.minProductYear !== undefined || query.maxProductYear !== undefined) {
      filters.push({
        attributes: {
          path: ['product_year'],
          ...(query.minProductYear !== undefined ? { gte: query.minProductYear } : {}),
          ...(query.maxProductYear !== undefined ? { lte: query.maxProductYear } : {}),
        },
      });
    }
    if (query.minOperationAmount !== undefined || query.maxOperationAmount !== undefined) {
      filters.push({
        attributes: {
          path: ['operation_amount'],
          ...(query.minOperationAmount !== undefined
            ? { gte: query.minOperationAmount }
            : {}),
          ...(query.maxOperationAmount !== undefined
            ? { lte: query.maxOperationAmount }
            : {}),
        },
      });
    }
    if (query.minRehn !== undefined || query.maxRehn !== undefined) {
      filters.push({
        attributes: {
          path: ['rehn'],
          ...(query.minRehn !== undefined ? { gte: query.minRehn } : {}),
          ...(query.maxRehn !== undefined ? { lte: query.maxRehn } : {}),
        },
      });
    }
    if (query.minEjare !== undefined || query.maxEjare !== undefined) {
      filters.push({
        attributes: {
          path: ['ejare'],
          ...(query.minEjare !== undefined ? { gte: query.minEjare } : {}),
          ...(query.maxEjare !== undefined ? { lte: query.maxEjare } : {}),
        },
      });
    }
    if (query.isPersonalSeller !== undefined) {
      filters.push({
        attributes: { path: ['by_person'], equals: query.isPersonalSeller },
      });
    }
    if (query.hasSuburb !== undefined) {
      filters.push({ attributes: { path: ['suburbs'], equals: query.hasSuburb } });
    }
    if (query.brand !== undefined) {
      filters.push({ attributes: { path: ['brand'], equals: query.brand } });
    }
    if (query.adType !== undefined) {
      filters.push({ attributes: { path: ['ad_type'], equals: query.adType } });
    }
    if (query.contractType !== undefined) {
      filters.push({
        attributes: { path: ['contractType'], equals: query.contractType },
      });
    }
    if (query.education !== undefined) {
      filters.push({ attributes: { path: ['education'], equals: query.education } });
    }

    return filters;
  }

  private async assertOwnership(userId: string, role: Role, id: string) {
    const advertisement = await this.prisma.advertisement.findUnique({
      where: { id },
    });
    if (!advertisement) {
      throw new NotFoundException('Advertisement not found');
    }
    if (advertisement.userId !== userId && !isAdminRole(role)) {
      throw new ForbiddenException('You do not own this advertisement');
    }
    return advertisement;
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

  private async assertStoreOwnership(userId: string, storeId: string) {
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      select: { userId: true },
    });
    if (!store || store.userId !== userId) {
      throw new BadRequestException(
        'storeId does not reference a store owned by the current user',
      );
    }
  }
}
