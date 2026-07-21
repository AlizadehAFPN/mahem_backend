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
