import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import { Prisma, Role } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { FindAdminUsersDto } from './dto/find-admin-users.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';

const userSelect = {
  id: true,
  mobile: true,
  username: true,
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
  constructor(private readonly prisma: PrismaService) {}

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
}
