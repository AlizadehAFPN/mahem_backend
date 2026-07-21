import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { CreateStoreOfferDto } from './dto/create-store-offer.dto';
import { FindStoreOffersDto } from './dto/find-store-offers.dto';
import { StoreOffersService } from './store-offers.service';

// Scoped under a specific store: creating an offer for it, and browsing its
// public, approved+paid offers. Cross-store routes (mine/:id) live in
// StoreOffersController at the flat `store-offers` prefix.
@ApiTags('store-offers')
@ApiBearerAuth()
@Controller('stores/:storeId/offers')
export class StoreOffersNestedController {
  constructor(private readonly storeOffersService: StoreOffersService) {}

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('storeId') storeId: string,
    @Body() dto: CreateStoreOfferDto,
  ) {
    return this.storeOffersService.create(user.id, storeId, dto);
  }

  @Public()
  @Get()
  findAll(@Param('storeId') storeId: string, @Query() query: FindStoreOffersDto) {
    return this.storeOffersService.findAllForStore(storeId, query);
  }
}
