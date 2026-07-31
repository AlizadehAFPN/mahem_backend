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

  // Every city's splash at once. The app caches the whole set and refreshes
  // it only when `version` below has moved, the same scheme as
  // /cities + /cities/version — see SplashScreensService.findAllPublic for
  // why it can't be a per-city lookup.
  @Public()
  @Get()
  findAllPublic() {
    return this.splashScreensService.findAllPublic();
  }

  // Declared before ':id'-shaped routes would be — 'version' must not be
  // swallowed as an id.
  @Public()
  @Get('version')
  getVersion() {
    return this.splashScreensService.getVersion();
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
