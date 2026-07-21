import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { OptionalJwtAccessGuard } from '../auth/guards/optional-jwt-access.guard';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { FindStoreOffersDto } from './dto/find-store-offers.dto';
import { UpdateStoreOfferDto } from './dto/update-store-offer.dto';
import { StoreOffersService } from './store-offers.service';

@ApiTags('store-offers')
@ApiBearerAuth()
@Controller('store-offers')
export class StoreOffersController {
  constructor(private readonly storeOffersService: StoreOffersService) {}

  @Get('mine')
  findMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: FindStoreOffersDto,
  ) {
    return this.storeOffersService.findMine(user.id, query);
  }

  @Public()
  @UseGuards(OptionalJwtAccessGuard)
  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user?: AuthenticatedUser) {
    return this.storeOffersService.findOne(id, user);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateStoreOfferDto,
  ) {
    return this.storeOffersService.update(user.id, user.role, id, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.storeOffersService.remove(user.id, user.role, id);
  }
}
