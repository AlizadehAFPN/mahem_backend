import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateAppSettingDto } from './dto/update-app-setting.dto';

const SINGLETON_ID = 'singleton';

// Returned before an admin has ever saved (no AppSetting row yet). Empty
// strings tell the RN app to fall back to its bundled i18n copy, so the
// About/Contact pages are never blank on a fresh backend.
const DEFAULT_SETTINGS = {
  id: SINGLETON_ID,
  aboutText: '',
  contactText: '',
  telegram: '',
  instagram: '',
  email: '',
  phone: '',
};

@Injectable()
export class AppSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  // Public: the whole editable content blob. Returns in-memory defaults (not a
  // 404) when nothing has been saved yet.
  async get() {
    const row = await this.prisma.appSetting.findUnique({
      where: { id: SINGLETON_ID },
    });
    return row ?? DEFAULT_SETTINGS;
  }

  // Cheap poll target for the RN app's AppSettingsSyncBridge — bumped by
  // bumpVersion() on every content update, so the app only refetches the full
  // content when this number has actually moved. Same scheme as
  // CategoriesService.getVersion.
  async getVersion() {
    const row = await this.prisma.appSettingVersion.findUnique({
      where: { id: 1 },
    });
    return { version: row?.version ?? 1 };
  }

  private bumpVersion() {
    return this.prisma.appSettingVersion.update({
      where: { id: 1 },
      data: { version: { increment: 1 } },
    });
  }

  // Admin: create-or-update the singleton content row and bump the version in
  // one transaction, mirroring CategoriesService.update.
  async update(dto: UpdateAppSettingDto) {
    const [setting] = await this.prisma.$transaction([
      this.prisma.appSetting.upsert({
        where: { id: SINGLETON_ID },
        create: { id: SINGLETON_ID, ...dto },
        update: dto,
      }),
      this.bumpVersion(),
    ]);
    return setting;
  }
}
