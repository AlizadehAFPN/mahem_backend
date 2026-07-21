import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import { Role } from '../../generated/prisma/client';
import { AdminFindStoreOffersDto } from '../../store-offers/dto/admin-find-store-offers.dto';
import { StoreOffersService } from '../../store-offers/store-offers.service';
import { RejectListingDto } from '../dto/reject-listing.dto';

@ApiTags('admin/store-offers')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
@Controller('admin/store-offers')
export class AdminStoreOffersController {
  constructor(private readonly storeOffersService: StoreOffersService) {}

  @Get()
  findAll(@Query() query: AdminFindStoreOffersDto) {
    return this.storeOffersService.adminFindAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.storeOffersService.findOne(id, user);
  }

  @Patch(':id/approve')
  approve(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.storeOffersService.approve(user.id, id);
  }

  @Patch(':id/reject')
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RejectListingDto,
  ) {
    return this.storeOffersService.reject(user.id, id, dto.reason);
  }

  @Patch(':id/confirm-payment')
  confirmPayment(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.storeOffersService.confirmPayment(user.id, id);
  }
}
