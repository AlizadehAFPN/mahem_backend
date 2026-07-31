import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import { Role } from '../../generated/prisma/client';
import { AdminStoreExpirySettingsService } from './admin-store-expiry-settings.service';
import { UpdateStoreExpirySettingDto } from './dto/update-store-expiry-setting.dto';

// Global store-subscription-extension window — SUPER_ADMIN only, same as
// AdminAdExpirySettingsController.
@ApiTags('admin/store-expiry-settings')
@ApiBearerAuth()
@Roles(Role.SUPER_ADMIN)
@Controller('admin/store-expiry-settings')
export class AdminStoreExpirySettingsController {
  constructor(
    private readonly storeExpirySettingsService: AdminStoreExpirySettingsService,
  ) {}

  @Get()
  get() {
    return this.storeExpirySettingsService.get();
  }

  @Patch()
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateStoreExpirySettingDto,
  ) {
    return this.storeExpirySettingsService.update(user.id, dto.expiryDays);
  }
}
