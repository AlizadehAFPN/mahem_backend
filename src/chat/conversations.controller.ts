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
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateConversationDto,
  ) {
    return this.chatService.getOrCreateConversation(
      user.id,
      dto.advertisementId,
    );
  }

  @Get()
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.chatService.listMine(user.id);
  }

  // Declared before the bare `:id` route below only for readability — Nest
  // matches in declaration order, so the more specific path has to come first.
  @Get(':id/messages')
  listMessages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query() query: FindMessagesDto,
  ) {
    return this.chatService.listMessages(user.id, id, query.page, query.limit);
  }

  // Thread metadata (ad title + counterparty) for a chat opened by id alone,
  // e.g. from a chat notification — unlike POST above there's no ad id to
  // get-or-create from, and unlike GET / it doesn't need the whole list.
  @Get(':id')
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.chatService.findOneForUser(user.id, id);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Patch(':id/read')
  markRead(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.chatService.markRead(user.id, id);
  }
}
