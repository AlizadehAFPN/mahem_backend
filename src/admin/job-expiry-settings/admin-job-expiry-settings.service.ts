import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

// Fixed id for the single settings row — see JobExpirySetting in schema.prisma.
const SETTINGS_ID = 'singleton';

@Injectable()
export class AdminJobExpirySettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get() {
    const setting = await this.prisma.jobExpirySetting.findUnique({
      where: { id: SETTINGS_ID },
    });
    return { expiryDays: setting?.expiryDays ?? null };
  }

  async update(adminId: string, expiryDays: number) {
    const setting = await this.prisma.jobExpirySetting.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, expiryDays, updatedById: adminId },
      update: { expiryDays, updatedById: adminId },
    });
    return { expiryDays: setting.expiryDays };
  }
}
