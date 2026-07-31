import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { OptionalJwtAccessGuard } from '../auth/guards/optional-jwt-access.guard';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { AdvertisementsService } from './advertisements.service';
import { CreateAdvertisementDto } from './dto/create-advertisement.dto';
import { FindAdvertisementsDto } from './dto/find-advertisements.dto';
import { RateAdvertisementDto } from './dto/rate-advertisement.dto';
import { UpdateAdvertisementDto } from './dto/update-advertisement.dto';

@ApiTags('advertisements')
@ApiBearerAuth()
@Controller('advertisements')
export class AdvertisementsController {
  constructor(private readonly advertisementsService: AdvertisementsService) {}

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAdvertisementDto,
  ) {
    return this.advertisementsService.create(user.id, dto);
  }

  @Public()
  @Get()
  findAll(@Query() query: FindAdvertisementsDto) {
    return this.advertisementsService.findAll(query);
  }

  @Get('mine')
  findMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: FindAdvertisementsDto,
  ) {
    return this.advertisementsService.findMine(user.id, query);
  }

  @Public()
  @UseGuards(OptionalJwtAccessGuard)
  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user?: AuthenticatedUser) {
    return this.advertisementsService.findOne(id, user);
  }

  @Post(':id/rating')
  rate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RateAdvertisementDto,
  ) {
    return this.advertisementsService.rate(user.id, id, dto.value);
  }

  // Owner-only ("تراز بازدید" / "پیش نمایش آگهی من") — total views, a
  // 22-day daily trend, and a viewer gender split. Not @Public(): the
  // service's assertOwnership rejects anyone but the ad's owner (or an
  // admin).
  @Get(':id/view-stats')
  viewStats(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.advertisementsService.getViewStats(user.id, user.role, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateAdvertisementDto,
  ) {
    return this.advertisementsService.update(user.id, user.role, id, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.advertisementsService.remove(user.id, user.role, id);
  }

  @Post(':id/renew')
  renew(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.advertisementsService.renew(user.id, user.role, id);
  }
}
