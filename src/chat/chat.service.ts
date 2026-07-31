import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UploadsService } from '../uploads/uploads.service';

const conversationInclude = {
  advertisement: { select: { id: true, title: true, images: true } },
  buyer: { select: { id: true, username: true, mobile: true, avatar: true } },
  seller: { select: { id: true, username: true, mobile: true, avatar: true } },
} satisfies Prisma.ConversationInclude;

export interface SendMessagePayload {
  text?: string | null;
  imageUrl?: string | null;
}

// "فعال کردن چت" on the ad-creation form (ContactInfoCard in the mobile app)
// rides into Advertisement.attributes like every other field without a column
// of its own. It defaults to on when posting, and ads created before the
// toggle existed carry nothing at all — so anything other than an explicit
// `false` means chat is available. Hiding the button in the app isn't enough
// on its own: notification deep links, older builds and the API itself all
// reach conversation creation directly, so turning the toggle off has to be
// enforced here to actually take the capability away.
function isChatEnabled(attributes: Prisma.JsonValue | null): boolean {
  if (!attributes || typeof attributes !== 'object' || Array.isArray(attributes)) {
    return true;
  }
  return (attributes as Record<string, unknown>).chatEnabled !== false;
}

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadsService: UploadsService,
  ) {}

  async getOrCreateConversation(buyerId: string, advertisementId: string) {
    const advertisement = await this.prisma.advertisement.findUnique({
      where: { id: advertisementId },
      select: { id: true, userId: true, attributes: true },
    });
    if (!advertisement) {
      throw new NotFoundException('Advertisement not found');
    }
    if (advertisement.userId === buyerId) {
      throw new ForbiddenException(
        'You cannot start a chat about your own advertisement',
      );
    }
    if (!isChatEnabled(advertisement.attributes)) {
      throw new ForbiddenException('Chat is disabled for this advertisement');
    }

    return this.prisma.conversation.upsert({
      where: {
        advertisementId_buyerId: { advertisementId, buyerId },
      },
      update: {},
      create: { advertisementId, buyerId, sellerId: advertisement.userId },
      include: conversationInclude,
    });
  }

  listMine(userId: string) {
    return this.prisma.conversation.findMany({
      where: { OR: [{ buyerId: userId }, { sellerId: userId }] },
      include: conversationInclude,
      orderBy: { lastMessageAt: 'desc' },
    });
  }

  // Deep-linking straight into a thread (tapping a NEW_CHAT_MESSAGE row in
  // پیام‌ها) only carries the conversation id, but the chat header still needs
  // the ad title and the counterparty — so hand back the same shape listMine
  // does, for a single thread the caller is a participant in.
  async findOneForUser(userId: string, id: string) {
    await this.assertParticipant(userId, id);
    return this.prisma.conversation.findUnique({
      where: { id },
      include: conversationInclude,
    });
  }

  async listConversationIdsForUser(userId: string): Promise<string[]> {
    const conversations = await this.prisma.conversation.findMany({
      where: { OR: [{ buyerId: userId }, { sellerId: userId }] },
      select: { id: true },
    });
    return conversations.map((c) => c.id);
  }

  async findConversationOrThrow(id: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }
    return conversation;
  }

  // Admin: conversation metadata (ad/buyer/seller) for the detail page header.
  async adminFindOne(id: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id },
      include: conversationInclude,
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }
    return conversation;
  }

  async assertParticipant(userId: string, id: string) {
    const conversation = await this.findConversationOrThrow(id);
    if (conversation.buyerId !== userId && conversation.sellerId !== userId) {
      throw new ForbiddenException(
        'You are not a participant in this conversation',
      );
    }
    return conversation;
  }

  async listMessages(
    userId: string,
    conversationId: string,
    page = 1,
    limit = 30,
  ) {
    await this.assertParticipant(userId, conversationId);
    return this.paginateMessages(conversationId, page, limit);
  }

  // A message is text, an image, or both. The image arrives as a URL, not as
  // bytes: the client POSTs the file to /uploads first (that endpoint owns the
  // size/mime limits) and sends the resulting URL here, so it is checked to be
  // one of our own uploads rather than an arbitrary remote host.
  async sendMessage(
    userId: string,
    conversationId: string,
    payload: SendMessagePayload,
  ) {
    await this.assertParticipant(userId, conversationId);

    const text = payload.text?.trim() || null;
    const imageUrl = payload.imageUrl?.trim() || null;
    if (!text && !imageUrl) {
      throw new BadRequestException(
        'A message must have text, an image, or both',
      );
    }
    if (imageUrl && !this.uploadsService.isManagedUploadUrl(imageUrl)) {
      throw new BadRequestException(
        'imageUrl must be an image uploaded through POST /uploads',
      );
    }

    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({
        data: { conversationId, senderId: userId, text, imageUrl },
      }),
      this.prisma.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: new Date() },
      }),
    ]);
    return message;
  }

  async markRead(userId: string, conversationId: string) {
    await this.assertParticipant(userId, conversationId);
    await this.prisma.message.updateMany({
      where: { conversationId, senderId: { not: userId }, readAt: null },
      data: { readAt: new Date() },
    });
  }

  // Admin: read-only visibility across all conversations, for support/moderation.
  async adminListAll(advertisementId?: string, page = 1, limit = 20) {
    const where = advertisementId ? { advertisementId } : {};
    const [items, total] = await Promise.all([
      this.prisma.conversation.findMany({
        where,
        include: conversationInclude,
        orderBy: { lastMessageAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.conversation.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async adminListMessages(conversationId: string, page = 1, limit = 50) {
    await this.findConversationOrThrow(conversationId);
    return this.paginateMessages(conversationId, page, limit);
  }

  private async paginateMessages(
    conversationId: string,
    page: number,
    limit: number,
  ) {
    const where = { conversationId };
    const [items, total] = await Promise.all([
      this.prisma.message.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.message.count({ where }),
    ]);
    // Reverse to chronological order (oldest first) for display.
    return { items: items.reverse(), total, page, limit };
  }
}
