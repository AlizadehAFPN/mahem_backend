import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string) {
    return this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    if (dto.cityId) {
      const city = await this.prisma.city.findUnique({
        where: { id: dto.cityId },
      });
      if (!city) {
        throw new BadRequestException('cityId does not reference an existing city');
      }
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: dto,
    });
  }

  async listBookmarks(userId: string) {
    return this.prisma.bookmark.findMany({
      where: { userId },
      include: { advertisement: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async addBookmark(userId: string, advertisementId: string) {
    const advertisement = await this.prisma.advertisement.findUnique({
      where: { id: advertisementId },
    });
    if (!advertisement) {
      throw new NotFoundException('Advertisement not found');
    }

    const existing = await this.prisma.bookmark.findUnique({
      where: { userId_advertisementId: { userId, advertisementId } },
    });
    if (existing) {
      return existing;
    }

    return this.prisma.bookmark.create({
      data: { userId, advertisementId },
    });
  }

  async removeBookmark(userId: string, advertisementId: string) {
    await this.prisma.bookmark.deleteMany({
      where: { userId, advertisementId },
    });
  }
}
