import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const conversationInclude = {
  advertisement: { select: { id: true, title: true, images: true } },
  buyer: { select: { id: true, username: true, mobile: true, avatar: true } },
  seller: { select: { id: true, username: true, mobile: true, avatar: true } },
} satisfies Prisma.ConversationInclude;

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrCreateConversation(buyerId: string, advertisementId: string) {
    const advertisement = await this.prisma.advertisement.findUnique({
      where: { id: advertisementId },
      select: { id: true, userId: true },
    });
    if (!advertisement) {
      throw new NotFoundException('Advertisement not found');
    }
    if (advertisement.userId === buyerId) {
      throw new ForbiddenException(
        'You cannot start a chat about your own advertisement',
      );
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

  async listConversationIdsForUser(userId: string): Promise<string[]> {
    const conversations = await this.prisma.conversation.findMany({
      where: { OR: [{ buyerId: userId }, { sellerId: userId }] },
      select: { id: true },
    });
    return conversations.map(c => c.id);
  }

  async findConversationOrThrow(id: string) {
    const conversation = await this.prisma.conversation.findUnique({ where: { id } });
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
      throw new ForbiddenException('You are not a participant in this conversation');
    }
    return conversation;
  }

  async listMessages(userId: string, conversationId: string, page = 1, limit = 30) {
    await this.assertParticipant(userId, conversationId);
    return this.paginateMessages(conversationId, page, limit);
  }

  async sendMessage(userId: string, conversationId: string, text: string) {
    await this.assertParticipant(userId, conversationId);
    const trimmed = text?.trim();
    if (!trimmed) {
      throw new BadRequestException('Message text cannot be empty');
    }

    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({
        data: { conversationId, senderId: userId, text: trimmed },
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

  private async paginateMessages(conversationId: string, page: number, limit: number) {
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
