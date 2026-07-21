import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import { Role } from '../../generated/prisma/client';
import { AdminFindStoresDto } from '../../stores/dto/admin-find-stores.dto';
import { StoresService } from '../../stores/stores.service';
import { RejectListingDto } from '../dto/reject-listing.dto';

@ApiTags('admin/stores')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
@Controller('admin/stores')
export class AdminStoresController {
  constructor(private readonly storesService: StoresService) {}

  @Get()
  findAll(@Query() query: AdminFindStoresDto) {
    return this.storesService.adminFindAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.storesService.findOne(id, user);
  }

  @Patch(':id/approve')
  approve(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.storesService.approve(user.id, id);
  }

  @Patch(':id/reject')
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RejectListingDto,
  ) {
    return this.storesService.reject(user.id, id, dto.reason);
  }

  @Patch(':id/confirm-payment')
  confirmPayment(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.storesService.confirmPayment(user.id, id);
  }
}
