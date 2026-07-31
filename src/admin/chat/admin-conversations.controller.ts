import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../auth/decorators/roles.decorator';
import { ChatService } from '../../chat/chat.service';
import { FindConversationsDto } from '../../chat/dto/find-conversations.dto';
import { FindMessagesDto } from '../../chat/dto/find-messages.dto';
import { Role } from '../../generated/prisma/client';

// Read-only: admins can view conversations for support/moderation but never
// send messages as a participant.
@ApiTags('admin/chat')
@ApiBearerAuth()
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
@Controller('admin/conversations')
export class AdminConversationsController {
  constructor(private readonly chatService: ChatService) {}

  @Get()
  findAll(@Query() query: FindConversationsDto) {
    return this.chatService.adminListAll(
      query.advertisementId,
      query.page,
      query.limit,
    );
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.chatService.adminFindOne(id);
  }

  @Get(':id/messages')
  listMessages(@Param('id') id: string, @Query() query: FindMessagesDto) {
    return this.chatService.adminListMessages(id, query.page, query.limit);
  }
}
