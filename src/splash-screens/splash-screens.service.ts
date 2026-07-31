import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSplashScreenDto } from './dto/create-splash-screen.dto';
import { UpdateSplashScreenDto } from './dto/update-splash-screen.dto';

@Injectable()
export class SplashScreensService {
  constructor(private readonly prisma: PrismaService) {}

  // Public: every city's splash in one call, trimmed to the two fields the
  // app actually uses. It downloads the whole set on launch rather than
  // asking per city, because a splash is only useful if its image is already
  // on disk when the city is switched to — fetching at that moment is always
  // too late. The table has at most one row per city, so this stays small.
  findAllPublic() {
    return this.prisma.splashScreen.findMany({
      select: { cityId: true, imageUrl: true },
    });
  }

  // Cheap poll target for the app's SplashSyncBridge — bumped by bumpVersion()
  // whenever any city's splash is added, replaced or removed, so a launch that
  // finds it unchanged can skip re-downloading anything.
  async getVersion() {
    const row = await this.prisma.splashScreenVersion.findUnique({
      where: { id: 1 },
    });
    return { version: row?.version ?? 1 };
  }

  private bumpVersion() {
    return this.prisma.splashScreenVersion.update({
      where: { id: 1 },
      data: { version: { increment: 1 } },
    });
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
  async upsert(dto: CreateSplashScreenDto) {
    const [splashScreen] = await this.prisma.$transaction([
      this.prisma.splashScreen.upsert({
        where: { cityId: dto.cityId },
        create: dto,
        update: { imageUrl: dto.imageUrl },
      }),
      this.bumpVersion(),
    ]);
    return splashScreen;
  }

  async update(id: string, dto: UpdateSplashScreenDto) {
    await this.findOne(id);
    const [splashScreen] = await this.prisma.$transaction([
      this.prisma.splashScreen.update({ where: { id }, data: dto }),
      this.bumpVersion(),
    ]);
    return splashScreen;
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.$transaction([
      this.prisma.splashScreen.delete({ where: { id } }),
      this.bumpVersion(),
    ]);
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
