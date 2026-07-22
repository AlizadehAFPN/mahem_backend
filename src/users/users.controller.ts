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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UpdateAlertRadiusDto } from './dto/update-alert-radius.dto';
import { UpdateLocationDto } from './dto/update-location.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getMe(user.id);
  }

  @Patch('me')
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(user.id, dto);
  }

  @Patch('me/location')
  updateLocation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateLocationDto,
  ) {
    return this.usersService.updateLocation(user.id, dto.lat, dto.lng);
  }

  @Patch('me/alert-radius')
  updateAlertRadius(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateAlertRadiusDto,
  ) {
    return this.usersService.updateAlertRadius(user.id, dto.alertRadiusKm);
  }

  @Get('me/bookmarks')
  listBookmarks(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.listBookmarks(user.id);
  }

  @Post('me/bookmarks/:advertisementId')
  addBookmark(
    @CurrentUser() user: AuthenticatedUser,
    @Param('advertisementId') advertisementId: string,
  ) {
    return this.usersService.addBookmark(user.id, advertisementId);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('me/bookmarks/:advertisementId')
  removeBookmark(
    @CurrentUser() user: AuthenticatedUser,
    @Param('advertisementId') advertisementId: string,
  ) {
    return this.usersService.removeBookmark(user.id, advertisementId);
  }
}
