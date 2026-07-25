import { Body, Controller, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import { Role } from '../../generated/prisma/client';
import { AdminNotificationsService } from './admin-notifications.service';
import { BroadcastNotificationDto } from './dto/broadcast-notification.dto';
import { SendNotificationDto } from './dto/send-notification.dto';

@ApiTags('admin/notifications')
@ApiBearerAuth()
@Roles(Role.SUPER_ADMIN)
@Controller('admin/notifications')
export class AdminNotificationsController {
  constructor(
    private readonly adminNotificationsService: AdminNotificationsService,
  ) {}

  @Post('users/:id')
  sendToUser(@Param('id') id: string, @Body() dto: SendNotificationDto) {
    return this.adminNotificationsService.sendToUser(id, dto);
  }

  @Post('broadcast')
  broadcast(@Body() dto: BroadcastNotificationDto) {
    return this.adminNotificationsService.broadcast(dto);
  }

  // Sends a real test push to the calling admin's own registered devices.
  @Post('test')
  sendTest(@CurrentUser() user: AuthenticatedUser) {
    return this.adminNotificationsService.sendTestToSelf(user.id);
  }
}
