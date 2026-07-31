import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import { Role } from '../../generated/prisma/client';
import { AdminFindJobsDto } from '../../jobs/dto/admin-find-jobs.dto';
import { UpdateJobDto } from '../../jobs/dto/update-job.dto';
import { JobsService } from '../../jobs/jobs.service';
import { RejectListingDto } from '../dto/reject-listing.dto';

@ApiTags('admin/jobs')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
@Controller('admin/jobs')
export class AdminJobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Get()
  findAll(@Query() query: AdminFindJobsDto) {
    return this.jobsService.adminFindAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.jobsService.findOne(id, user);
  }

  @Patch(':id/approve')
  approve(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.jobsService.approve(user.id, id);
  }

  @Patch(':id/reject')
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RejectListingDto,
  ) {
    return this.jobsService.reject(user.id, id, dto.reason);
  }

  @Patch(':id/confirm-payment')
  confirmPayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.jobsService.confirmPayment(user.id, id);
  }

  // Only a SUPER_ADMIN may directly edit a job posting's content fields
  // (title, description, salary, manager/registerCode/phone/mobile/fax/
  // address/telegram/instagram/email, banner, logo, lat/lng, categoryId,
  // cityId — see UpdateJobDto) from the admin panel — overrides the
  // class-level ADMIN|SUPER_ADMIN roles. Mirrors
  // AdminAdvertisementsController.adminUpdate.
  @Roles(Role.SUPER_ADMIN)
  @Patch(':id')
  adminUpdate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateJobDto,
  ) {
    return this.jobsService.update(user.id, Role.SUPER_ADMIN, id, dto);
  }
}
