import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { NotificationsModule } from '../notifications/notifications.module';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';
import { ConversationsController } from './conversations.controller';

@Module({
  // Registered standalone (like AuthModule does) since every sign/verify call
  // passes its secret explicitly — no shared JwtModule config needed.
  imports: [JwtModule.register({}), NotificationsModule],
  controllers: [ConversationsController],
  providers: [ChatGateway, ChatService],
  exports: [ChatService],
})
export class ChatModule {}
