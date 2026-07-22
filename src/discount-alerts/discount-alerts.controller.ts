import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { DiscountAlertsService } from './discount-alerts.service';
import { SetDiscountAlertsDto } from './dto/set-discount-alerts.dto';

@ApiTags('discount-alerts')
@ApiBearerAuth()
@Controller('discount-alerts')
export class DiscountAlertsController {
  constructor(private readonly discountAlertsService: DiscountAlertsService) {}

  @Get()
  getMine(@CurrentUser() user: AuthenticatedUser) {
    return this.discountAlertsService.getMine(user.id);
  }

  @Put()
  setMine(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SetDiscountAlertsDto,
  ) {
    return this.discountAlertsService.setMine(user.id, dto.categoryIds);
  }
}
