import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

// Fixed id for the single settings row — see StoreExpirySetting in schema.prisma.
const SETTINGS_ID = 'singleton';

@Injectable()
export class AdminStoreExpirySettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get() {
    const setting = await this.prisma.storeExpirySetting.findUnique({
      where: { id: SETTINGS_ID },
    });
    return { expiryDays: setting?.expiryDays ?? null };
  }

  async update(adminId: string, expiryDays: number) {
    const setting = await this.prisma.storeExpirySetting.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, expiryDays, updatedById: adminId },
      update: { expiryDays, updatedById: adminId },
    });
    return { expiryDays: setting.expiryDays };
  }
}
