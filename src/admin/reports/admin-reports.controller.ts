import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Role } from '../../generated/prisma/client';
import { FindAdminReportsDto } from '../../reports/dto/find-admin-reports.dto';
import { UpdateReportStatusDto } from '../../reports/dto/update-report-status.dto';
import { ReportsService } from '../../reports/reports.service';

@ApiTags('admin/reports')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
@Controller('admin/reports')
export class AdminReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get()
  findAll(@Query() query: FindAdminReportsDto) {
    return this.reportsService.adminFindAll(query);
  }

  @Patch(':id')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateReportStatusDto) {
    return this.reportsService.updateStatus(id, dto);
  }
}
