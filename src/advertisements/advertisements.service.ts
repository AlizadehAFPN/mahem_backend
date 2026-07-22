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
  Prisma,
  Role,
} from '../generated/prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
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
  user: { select: { id: true, username: true } },
} satisfies Prisma.AdvertisementInclude;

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
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(userId: string, dto: CreateAdvertisementDto) {
    await this.assertCategoryExists(dto.categoryId);
    await this.assertCityExists(dto.cityId);

    return this.prisma.advertisement.create({
      data: { ...dto, userId },
      include: listInclude,
    });
  }

  async findAll(query: FindAdvertisementsDto) {
    return this.paginate(
      {
        ...this.buildWhere(query),
        status: ListingStatus.ACTIVE,
        approvalStatus: ApprovalStatus.APPROVED,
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

    if (advertisement.approvalStatus !== ApprovalStatus.APPROVED) {
      const isOwner = currentUser?.id === advertisement.userId;
      const isAdmin = currentUser && isAdminRole(currentUser.role);
      if (!isOwner && !isAdmin) {
        throw new NotFoundException('Advertisement not found');
      }
      return advertisement;
    }

    return this.prisma.advertisement.update({
      where: { id },
      data: { viewsCount: { increment: 1 } },
      include: listInclude,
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

    return updated;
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
    { page = 1, limit = 20, sort }: FindAdvertisementsDto,
  ) {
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
        ? { category: { parentId: query.parentCategoryId } }
        : {}),
      ...(query.excludeParentCategoryId
        ? { category: { parentId: { not: query.excludeParentCategoryId } } }
        : {}),
      ...(query.cityId ? { cityId: query.cityId } : {}),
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
    };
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
}
