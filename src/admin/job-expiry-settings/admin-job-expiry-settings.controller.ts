import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import { Role } from '../../generated/prisma/client';
import { AdminJobExpirySettingsService } from './admin-job-expiry-settings.service';
import { UpdateJobExpirySettingDto } from './dto/update-job-expiry-setting.dto';

// Global job-posting-expiry window — SUPER_ADMIN only, same as
// AdminAdExpirySettingsController.
@ApiTags('admin/job-expiry-settings')
@ApiBearerAuth()
@Roles(Role.SUPER_ADMIN)
@Controller('admin/job-expiry-settings')
export class AdminJobExpirySettingsController {
  constructor(
    private readonly jobExpirySettingsService: AdminJobExpirySettingsService,
  ) {}

  @Get()
  get() {
    return this.jobExpirySettingsService.get();
  }

  @Patch()
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateJobExpirySettingDto,
  ) {
    return this.jobExpirySettingsService.update(user.id, dto.expiryDays);
  }
}
