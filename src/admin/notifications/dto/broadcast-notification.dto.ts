import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { SendNotificationDto } from './send-notification.dto';

export class BroadcastNotificationDto extends SendNotificationDto {
  // When set, the broadcast is limited to users whose profile city matches
  // this id. Omitted/empty means "send to all users".
  @ApiPropertyOptional({
    description: 'Limit the broadcast to users in this city; omit to send to all.',
  })
  @IsOptional()
  @IsString()
  cityId?: string;
}
