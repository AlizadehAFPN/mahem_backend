import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DiscountAlertsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMine(userId: string) {
    const prefs = await this.prisma.discountAlertPreference.findMany({
      where: { userId },
      include: { category: true },
      orderBy: { createdAt: 'asc' },
    });
    return {
      categoryIds: prefs.map((p) => p.categoryId),
      categories: prefs.map((p) => p.category),
    };
  }

  // Replaces the user's whole selection with `categoryIds`. Rows not in the
  // new set are removed; new ones are added; unchanged ones are left intact.
  async setMine(userId: string, categoryIds: string[]) {
    const unique = [...new Set(categoryIds)];

    if (unique.length === 0) {
      await this.prisma.discountAlertPreference.deleteMany({
        where: { userId },
      });
      return this.getMine(userId);
    }

    const existingCount = await this.prisma.category.count({
      where: { id: { in: unique } },
    });
    if (existingCount !== unique.length) {
      throw new BadRequestException(
        'One or more categoryIds do not reference an existing category',
      );
    }

    await this.prisma.$transaction([
      this.prisma.discountAlertPreference.deleteMany({
        where: { userId, categoryId: { notIn: unique } },
      }),
      ...unique.map((categoryId) =>
        this.prisma.discountAlertPreference.upsert({
          where: { userId_categoryId: { userId, categoryId } },
          create: { userId, categoryId },
          update: {},
        }),
      ),
    ]);

    return this.getMine(userId);
  }
}
