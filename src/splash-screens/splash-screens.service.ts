import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSplashScreenDto } from './dto/create-splash-screen.dto';
import { UpdateSplashScreenDto } from './dto/update-splash-screen.dto';

@Injectable()
export class SplashScreensService {
  constructor(private readonly prisma: PrismaService) {}

  // Public: returns null (not a 404) when the city has no splash screen
  // configured, so the client can fall back to its bundled default image.
  findByCity(cityId: string) {
    return this.prisma.splashScreen.findUnique({ where: { cityId } });
  }

  // Admin: lists every city's splash screen, including the city itself.
  findAll() {
    return this.prisma.splashScreen.findMany({
      include: { city: true },
      orderBy: { city: { name: 'asc' } },
    });
  }

  // One splash screen per city — create-or-replace so the admin panel
  // doesn't need to know whether one already exists for the city.
  upsert(dto: CreateSplashScreenDto) {
    return this.prisma.splashScreen.upsert({
      where: { cityId: dto.cityId },
      create: dto,
      update: { imageUrl: dto.imageUrl },
    });
  }

  async update(id: string, dto: UpdateSplashScreenDto) {
    await this.findOne(id);
    return this.prisma.splashScreen.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.splashScreen.delete({ where: { id } });
  }

  private async findOne(id: string) {
    const splashScreen = await this.prisma.splashScreen.findUnique({
      where: { id },
    });
    if (!splashScreen) {
      throw new NotFoundException('Splash screen not found');
    }
    return splashScreen;
  }
}
