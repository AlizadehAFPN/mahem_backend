import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../generated/prisma/client';
import { AppSettingsService } from './app-settings.service';
import { UpdateAppSettingDto } from './dto/update-app-setting.dto';

@ApiTags('app-settings')
@ApiBearerAuth()
@Controller('app-settings')
export class AppSettingsController {
  constructor(private readonly appSettingsService: AppSettingsService) {}

  @Public()
  @Get()
  get() {
    return this.appSettingsService.get();
  }

  @Public()
  @Get('version')
  getVersion() {
    return this.appSettingsService.getVersion();
  }

  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Patch()
  update(@Body() dto: UpdateAppSettingDto) {
    return this.appSettingsService.update(dto);
  }
}
