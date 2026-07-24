import { Body, Controller, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Role } from '../../generated/prisma/client';
import { AdminNotificationsService } from './admin-notifications.service';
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
  broadcast(@Body() dto: SendNotificationDto) {
    return this.adminNotificationsService.broadcast(dto);
  }
}
