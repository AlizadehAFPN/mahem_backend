import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Role } from '../../generated/prisma/client';
import { AdminAnalyticsService } from './admin-analytics.service';
import { AnalyticsOverviewDto } from './dto/analytics-overview.dto';

@ApiTags('admin/analytics')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
@Controller('admin/analytics')
export class AdminAnalyticsController {
  constructor(private readonly adminAnalyticsService: AdminAnalyticsService) {}

  @Get('overview')
  getOverview(@Query() dto: AnalyticsOverviewDto) {
    return this.adminAnalyticsService.getOverview(dto);
  }
}
