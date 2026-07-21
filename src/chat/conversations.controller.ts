import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { ChatService } from './chat.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { FindMessagesDto } from './dto/find-messages.dto';

@ApiTags('chat')
@ApiBearerAuth()
@Controller('chat/conversations')
export class ConversationsController {
  constructor(private readonly chatService: ChatService) {}

  // Get-or-create: the buyer starts (or resumes) a conversation about an
  // advertisement. Real-time delivery happens over the Socket.IO gateway
  // (see ChatGateway) — this just establishes/returns the thread.
  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateConversationDto) {
    return this.chatService.getOrCreateConversation(user.id, dto.advertisementId);
  }

  @Get()
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.chatService.listMine(user.id);
  }

  @Get(':id/messages')
  listMessages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query() query: FindMessagesDto,
  ) {
    return this.chatService.listMessages(user.id, id, query.page, query.limit);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Patch(':id/read')
  markRead(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.chatService.markRead(user.id, id);
  }
}
