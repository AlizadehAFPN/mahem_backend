import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import { Role } from '../../generated/prisma/client';
import { AdminAdExpirySettingsService } from './admin-ad-expiry-settings.service';
import { UpdateAdExpirySettingDto } from './dto/update-ad-expiry-setting.dto';

// Global default advertisement-expiry window — SUPER_ADMIN only (see
// project note: only super admin may set this, unlike the broader
// ADMIN/SUPER_ADMIN moderation actions elsewhere in /admin).
@ApiTags('admin/ad-expiry-settings')
@ApiBearerAuth()
@Roles(Role.SUPER_ADMIN)
@Controller('admin/ad-expiry-settings')
export class AdminAdExpirySettingsController {
  constructor(
    private readonly adExpirySettingsService: AdminAdExpirySettingsService,
  ) {}

  @Get()
  get() {
    return this.adExpirySettingsService.get();
  }

  @Patch()
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateAdExpirySettingDto,
  ) {
    return this.adExpirySettingsService.update(user.id, dto.expiryDays);
  }
}
