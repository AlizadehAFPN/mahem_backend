import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtConfig } from '../config/configuration';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { NotificationType } from '../generated/prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { ChatService } from './chat.service';

function userRoom(userId: string): string {
  return `user:${userId}`;
}

function conversationRoom(conversationId: string): string {
  return `conversation:${conversationId}`;
}

const IMAGE_MESSAGE_PREVIEW = 'تصویر فرستاد';

// One-line summary of a message for the notification body: its text (clipped),
// or a stand-in for an image-only message. A captioned image previews as the
// caption — that reads better than prefixing every one of them.
function messagePreview(
  text: string | null,
  imageUrl: string | null,
): string {
  if (!text) {
    return imageUrl ? IMAGE_MESSAGE_PREVIEW : '';
  }
  return text.length > 200 ? `${text.slice(0, 200)}…` : text;
}

// Auth guards from the HTTP layer don't apply to WS gateways — the access
// token is verified manually here using the same JwtService/secret as
// JwtAccessStrategy, passed via the socket handshake instead of a header.
@WebSocketGateway({ cors: true, namespace: '/chat' })
export class ChatGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;

  private readonly logger = new Logger(ChatGateway.name);
  private readonly jwtConfig: JwtConfig;

  constructor(
    private readonly jwtService: JwtService,
    configService: ConfigService,
    private readonly chatService: ChatService,
    private readonly notificationsService: NotificationsService,
  ) {
    this.jwtConfig = configService.getOrThrow<JwtConfig>('jwt');
  }

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token as string | undefined;
      if (!token) {
        throw new Error('Missing auth token');
      }

      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.jwtConfig.accessSecret,
      });
      client.data.userId = payload.sub;

      await client.join(userRoom(payload.sub));
      const conversationIds = await this.chatService.listConversationIdsForUser(
        payload.sub,
      );
      await Promise.all(
        conversationIds.map((id) => client.join(conversationRoom(id))),
      );
    } catch (error) {
      this.logger.warn(
        `Rejected socket connection: ${(error as Error).message}`,
      );
      client.disconnect(true);
    }
  }

  // Called by the client right after POST /chat/conversations resolves, so a
  // brand-new thread (not yet known at connect time) starts receiving events.
  @SubscribeMessage('conversation:join')
  async handleJoinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string },
  ) {
    const userId = client.data.userId as string | undefined;
    if (!userId) {
      throw new WsException('Not authenticated');
    }
    await this.chatService.assertParticipant(userId, data.conversationId);
    await client.join(conversationRoom(data.conversationId));
  }

  // `text` and `imageUrl` are both optional individually — ChatService rejects
  // the payload only if neither is present.
  @SubscribeMessage('message:send')
  async handleMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: { conversationId: string; text?: string; imageUrl?: string },
  ) {
    const userId = client.data.userId as string | undefined;
    if (!userId) {
      throw new WsException('Not authenticated');
    }

    const conversation = await this.chatService.assertParticipant(
      userId,
      data.conversationId,
    );
    const message = await this.chatService.sendMessage(
      userId,
      data.conversationId,
      { text: data.text, imageUrl: data.imageUrl },
    );

    this.server
      .to(conversationRoom(data.conversationId))
      .emit('message:new', message);

    const recipientId =
      conversation.buyerId === userId
        ? conversation.sellerId
        : conversation.buyerId;
    const notification = await this.notificationsService.create({
      userId: recipientId,
      type: NotificationType.NEW_CHAT_MESSAGE,
      title: 'پیام جدید',
      // An image sent without a caption has no text to preview, and the
      // notification list / push payload are text-only — so it gets a fixed
      // stand-in instead of an empty body.
      body: messagePreview(message.text, message.imageUrl),
      entityType: 'Conversation',
      entityId: data.conversationId,
    });
    this.server
      .to(userRoom(recipientId))
      .emit('notification:new', notification);

    return message;
  }
}
