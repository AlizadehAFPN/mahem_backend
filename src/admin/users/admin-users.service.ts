import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import { Prisma, Role } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { UploadsService } from '../../uploads/uploads.service';
import { FindAdminUsersDto } from './dto/find-admin-users.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';

const userSelect = {
  id: true,
  mobile: true,
  username: true,
  avatar: true,
  sex: true,
  role: true,
  cityId: true,
  city: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      advertisements: true,
      stores: true,
      jobs: true,
      bookmarks: true,
      deviceTokens: true,
    },
  },
} satisfies Prisma.UserSelect;

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadsService: UploadsService,
  ) {}

  async findAll({ search, role, page = 1, limit = 20 }: FindAdminUsersDto) {
    const where: Prisma.UserWhereInput = {
      ...(role ? { role } : {}),
      ...(search
        ? {
            OR: [
              { mobile: { contains: search, mode: 'insensitive' } },
              { username: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: userSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: userSelect,
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  // Registered push devices for a user, newest-updated first. The raw FCM
  // token is deliberately NOT returned — only human-readable metadata the
  // admin panel shows.
  async listDevices(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.prisma.deviceToken.findMany({
      where: { userId: id },
      select: {
        id: true,
        platform: true,
        deviceName: true,
        deviceModel: true,
        osName: true,
        osVersion: true,
        appVersion: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async updateRole(
    actingUser: AuthenticatedUser,
    targetId: string,
    dto: UpdateUserRoleDto,
  ) {
    const target = await this.prisma.user.findUnique({
      where: { id: targetId },
    });
    if (!target) {
      throw new NotFoundException('User not found');
    }

    if (actingUser.id === targetId && dto.role !== Role.SUPER_ADMIN) {
      throw new ForbiddenException('You cannot change your own role');
    }

    if (target.role === Role.SUPER_ADMIN && dto.role !== Role.SUPER_ADMIN) {
      const superAdminCount = await this.prisma.user.count({
        where: { role: Role.SUPER_ADMIN },
      });
      if (superAdminCount <= 1) {
        throw new BadRequestException('At least one super admin must remain');
      }
    }

    return this.prisma.user.update({
      where: { id: targetId },
      data: { role: dto.role },
      select: userSelect,
    });
  }

  // Permanently deletes a user and every trace of their activity. All owned
  // rows — advertisements, stores, jobs, bookmarks, reports, notifications,
  // device tokens, ratings, discount-alert preferences, conversations and
  // messages — are removed by ON DELETE CASCADE (verified against the DB FKs),
  // which also cascades their own children (views/ratings/bookmarks/reports on
  // the user's ads, etc.). The only rows that would otherwise survive as
  // SET NULL are the views this user made on other people's listings and the
  // OTP codes tied to their mobile, so those are purged explicitly first.
  //
  // Actor references on OTHER users' data (reviewedBy/paymentConfirmedBy) and
  // global expiry settings (updatedBy) are intentionally left as SET NULL —
  // deleting those would destroy content that belongs to other users.
  //
  // Irreversible: guarded so an admin cannot delete themselves or a super
  // admin (demote first).
  async deleteUser(actingUser: AuthenticatedUser, targetId: string) {
    const target = await this.prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, mobile: true, role: true, avatar: true },
    });
    if (!target) {
      throw new NotFoundException('User not found');
    }
    if (actingUser.id === targetId) {
      throw new BadRequestException('You cannot delete your own account');
    }
    if (target.role === Role.SUPER_ADMIN) {
      throw new BadRequestException(
        'A super admin cannot be deleted; demote them to a normal role first',
      );
    }

    // Collect every uploaded image the user owns BEFORE the cascade removes
    // the rows, so we can delete the files from disk afterwards: their avatar,
    // all advertisement images, each store's/job's images, logo and banner, and
    // every image they sent in a chat.
    const [ads, stores, jobs, imageMessages] = await Promise.all([
      this.prisma.advertisement.findMany({
        where: { userId: targetId },
        select: { images: true },
      }),
      this.prisma.store.findMany({
        where: { userId: targetId },
        select: { images: true, logo: true, banner: true },
      }),
      this.prisma.job.findMany({
        where: { userId: targetId },
        select: { banner: true, logo: true },
      }),
      this.prisma.message.findMany({
        where: { senderId: targetId, imageUrl: { not: null } },
        select: { imageUrl: true },
      }),
    ]);
    const imageUrls: Array<string | null> = [
      target.avatar,
      ...ads.flatMap((a) => a.images),
      ...stores.flatMap((s) => [...s.images, s.logo, s.banner]),
      ...jobs.flatMap((j) => [j.banner, j.logo]),
      ...imageMessages.map((m) => m.imageUrl),
    ];

    await this.prisma.$transaction([
      this.prisma.advertisementView.deleteMany({
        where: { viewerId: targetId },
      }),
      this.prisma.storeView.deleteMany({ where: { viewerId: targetId } }),
      this.prisma.jobView.deleteMany({ where: { viewerId: targetId } }),
      this.prisma.otpCode.deleteMany({ where: { mobile: target.mobile } }),
      this.prisma.user.delete({ where: { id: targetId } }),
    ]);

    // Files are deleted only after the DB rows are gone (best-effort — missing
    // files are ignored and never fail the deletion).
    const deletedFiles = await this.uploadsService.removeByUrls(imageUrls);

    return { deleted: true, deletedFiles };
  }
}
