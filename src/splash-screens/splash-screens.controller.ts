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
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../generated/prisma/client';
import { CreateSplashScreenDto } from './dto/create-splash-screen.dto';
import { UpdateSplashScreenDto } from './dto/update-splash-screen.dto';
import { SplashScreensService } from './splash-screens.service';

@ApiTags('splash-screens')
@Controller('splash-screens')
export class SplashScreensController {
  constructor(private readonly splashScreensService: SplashScreensService) {}

  @Public()
  @Get()
  findByCity(@Query('cityId') cityId: string) {
    return this.splashScreensService.findByCity(cityId);
  }

  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Get('all')
  findAll() {
    return this.splashScreensService.findAll();
  }

  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Post()
  upsert(@Body() dto: CreateSplashScreenDto) {
    return this.splashScreensService.upsert(dto);
  }

  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateSplashScreenDto) {
    return this.splashScreensService.update(id, dto);
  }

  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.splashScreensService.remove(id);
  }
}
