import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AdvertisementsService } from '../../advertisements/advertisements.service';
import { AdminFindAdvertisementsDto } from '../../advertisements/dto/admin-find-advertisements.dto';
import { UpdateAdvertisementDto } from '../../advertisements/dto/update-advertisement.dto';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import { Role } from '../../generated/prisma/client';
import { RejectListingDto } from '../dto/reject-listing.dto';
import { SetAdvertisementExpiryDto } from '../dto/set-advertisement-expiry.dto';

@ApiTags('admin/advertisements')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
@Controller('admin/advertisements')
export class AdminAdvertisementsController {
  constructor(private readonly advertisementsService: AdvertisementsService) {}

  @Get()
  findAll(@Query() query: AdminFindAdvertisementsDto) {
    return this.advertisementsService.adminFindAll(query);
  }

  // adminFindOne, not findOne: same payload plus the derived
  // `expiresAtEstimated` the panel shows when an ad carries no stored expiry
  // (see AdvertisementsService.adminFindOne).
  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.advertisementsService.adminFindOne(id, user);
  }

  @Patch(':id/approve')
  approve(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.advertisementsService.approve(user.id, id);
  }

  @Patch(':id/reject')
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RejectListingDto,
  ) {
    return this.advertisementsService.reject(user.id, id, dto.reason);
  }

  @Patch(':id/confirm-payment')
  confirmPayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.advertisementsService.confirmPayment(user.id, id);
  }

  // Only a SUPER_ADMIN may directly edit an ad's content fields (title,
  // description, price, images, lat/lng, contactInfo, attributes,
  // categoryId, cityId — see UpdateAdvertisementDto) from the admin panel —
  // overrides the class-level ADMIN|SUPER_ADMIN roles. Reuses the same
  // owner-facing update() the mobile app's edit flow calls; passing
  // Role.SUPER_ADMIN here makes assertOwnership/assertNotRejected/
  // assertNotArchivedStatusChange bypass regardless of who owns the ad.
  @Roles(Role.SUPER_ADMIN)
  @Patch(':id')
  adminUpdate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateAdvertisementDto,
  ) {
    return this.advertisementsService.update(user.id, Role.SUPER_ADMIN, id, dto);
  }

  // Only a SUPER_ADMIN may override an ad's expiry/archive state (see
  // AdExpirySetting) — overrides the class-level ADMIN|SUPER_ADMIN roles.
  @Roles(Role.SUPER_ADMIN)
  @Patch(':id/expiry')
  setExpiry(@Param('id') id: string, @Body() dto: SetAdvertisementExpiryDto) {
    return this.advertisementsService.setExpiry(id, new Date(dto.expiresAt));
  }

  @Roles(Role.SUPER_ADMIN)
  @Patch(':id/archive')
  archive(@Param('id') id: string) {
    return this.advertisementsService.archive(id);
  }
}
