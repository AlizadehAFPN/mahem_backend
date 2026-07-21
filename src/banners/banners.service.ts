import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBannerDto } from './dto/create-banner.dto';
import { UpdateBannerDto } from './dto/update-banner.dto';

@Injectable()
export class BannersService {
  constructor(private readonly prisma: PrismaService) {}

  findActive(cityId: string) {
    if (!cityId) {
      throw new BadRequestException('cityId is required');
    }
    return this.prisma.banner.findMany({
      where: { isActive: true, cityId },
      orderBy: { order: 'asc' },
    });
  }

  // Admin: includes inactive banners across all cities, unlike the public
  // findActive(); includes the city so the admin panel can display it.
  findAll() {
    return this.prisma.banner.findMany({
      include: { city: true },
      orderBy: { order: 'asc' },
    });
  }

  async findOne(id: string) {
    const banner = await this.prisma.banner.findUnique({ where: { id } });
    if (!banner) {
      throw new NotFoundException('Banner not found');
    }
    return banner;
  }

  create(dto: CreateBannerDto) {
    return this.prisma.banner.create({ data: dto });
  }

  async update(id: string, dto: UpdateBannerDto) {
    await this.findOne(id);
    return this.prisma.banner.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.banner.delete({ where: { id } });
  }
}
