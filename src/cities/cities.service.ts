import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCityDto } from './dto/create-city.dto';
import { UpdateCityDto } from './dto/update-city.dto';

@Injectable()
export class CitiesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.city.findMany({ orderBy: { name: 'asc' } });
  }

  async findOne(id: string) {
    const city = await this.prisma.city.findUnique({ where: { id } });
    if (!city) {
      throw new NotFoundException('City not found');
    }
    return city;
  }

  // Cheap poll target for clients that cache the city list locally (see the
  // RN app's CitiesSyncBridge) — bumped by bumpVersion() whenever a city is
  // created/updated/deleted.
  async getVersion() {
    const row = await this.prisma.cityVersion.findUnique({ where: { id: 1 } });
    return { version: row?.version ?? 1 };
  }

  private bumpVersion() {
    return this.prisma.cityVersion.update({
      where: { id: 1 },
      data: { version: { increment: 1 } },
    });
  }

  async create(dto: CreateCityDto) {
    const [city] = await this.prisma.$transaction([
      this.prisma.city.create({ data: dto }),
      this.bumpVersion(),
    ]);
    return city;
  }

  async update(id: string, dto: UpdateCityDto) {
    await this.findOne(id);
    const [city] = await this.prisma.$transaction([
      this.prisma.city.update({ where: { id }, data: dto }),
      this.bumpVersion(),
    ]);
    return city;
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.$transaction([
      this.prisma.city.delete({ where: { id } }),
      this.bumpVersion(),
    ]);
  }
}
