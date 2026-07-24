import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType } from '../../generated/prisma/client';
import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PushService } from '../../push/push.service';
import { SendNotificationDto } from './dto/send-notification.dto';

@Injectable()
export class AdminNotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly pushService: PushService,
  ) {}

  async sendToUser(targetId: string, dto: SendNotificationDto) {
    const target = await this.prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, deviceTokens: { select: { token: true } } },
    });
    if (!target) {
      throw new NotFoundException('User not found');
    }

    await this.notificationsService.create({
      userId: target.id,
      type: NotificationType.ADMIN_MESSAGE,
      title: dto.title,
      body: dto.body,
    });

    const tokens = target.deviceTokens.map(t => t.token);
    const result = await this.pushService.sendToTokens(tokens, {
      title: dto.title,
      body: dto.body,
    });
    await this.pruneInvalidTokens(result.invalidTokens);

    return { notified: true, pushSuccessCount: result.successCount };
  }

  async broadcast(dto: SendNotificationDto) {
    const users = await this.prisma.user.findMany({ select: { id: true } });

    await this.prisma.notification.createMany({
      data: users.map(u => ({
        userId: u.id,
        type: NotificationType.ADMIN_MESSAGE,
        title: dto.title,
        body: dto.body,
      })),
    });

    const deviceTokens = await this.prisma.deviceToken.findMany({
      select: { token: true },
    });
    const result = await this.pushService.sendToTokens(
      deviceTokens.map(t => t.token),
      { title: dto.title, body: dto.body },
    );
    await this.pruneInvalidTokens(result.invalidTokens);

    return {
      usersNotified: users.length,
      pushSuccessCount: result.successCount,
    };
  }

  private async pruneInvalidTokens(invalidTokens: string[]) {
    if (invalidTokens.length > 0) {
      await this.prisma.deviceToken.deleteMany({
        where: { token: { in: invalidTokens } },
      });
    }
  }
}
