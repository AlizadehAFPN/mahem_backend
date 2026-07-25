import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, Prisma } from '../../generated/prisma/client';
import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PushService } from '../../push/push.service';
import { BroadcastNotificationDto } from './dto/broadcast-notification.dto';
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

    const tokens = target.deviceTokens.map((t) => t.token);
    const result = await this.pushService.sendToTokens(tokens, {
      title: dto.title,
      body: dto.body,
    });
    await this.pruneInvalidTokens(result.invalidTokens);

    return {
      notified: true,
      deviceCount: tokens.length,
      pushSuccessCount: result.successCount,
      pushFailureCount: result.failureCount,
    };
  }

  // Sends a real push to the acting admin's OWN devices so they can verify,
  // on their phone, that delivery works end-to-end. Does not write a stored
  // notification row — this is a diagnostic ping, not an announcement.
  async sendTestToSelf(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { deviceTokens: { select: { token: true } } },
    });
    const tokens = user?.deviceTokens.map((t) => t.token) ?? [];
    const result = await this.pushService.sendToTokens(tokens, {
      title: 'نوتیفیکیشن تست ✅',
      body: 'اگر این پیام را می‌بینید، ارسال نوتیفیکیشن به این دستگاه کار می‌کند.',
    });
    await this.pruneInvalidTokens(result.invalidTokens);

    return {
      pushEnabled: this.pushService.enabled,
      deviceCount: tokens.length,
      pushSuccessCount: result.successCount,
      pushFailureCount: result.failureCount,
    };
  }

  async broadcast(dto: BroadcastNotificationDto) {
    // Optional city filter — when set, only users (and their devices) in that
    // city are targeted. Validate the city so a typo doesn't silently reach 0
    // users.
    const cityId = dto.cityId?.trim() || undefined;
    if (cityId) {
      const city = await this.prisma.city.findUnique({ where: { id: cityId } });
      if (!city) {
        throw new NotFoundException('City not found');
      }
    }
    const userWhere: Prisma.UserWhereInput = cityId ? { cityId } : {};

    const users = await this.prisma.user.findMany({
      where: userWhere,
      select: { id: true },
    });

    await this.prisma.notification.createMany({
      data: users.map((u) => ({
        userId: u.id,
        type: NotificationType.ADMIN_MESSAGE,
        title: dto.title,
        body: dto.body,
      })),
    });

    const deviceTokens = await this.prisma.deviceToken.findMany({
      // Scope tokens to the same targeted users when a city is selected.
      where: cityId ? { user: { cityId } } : {},
      select: { token: true },
    });
    const result = await this.pushService.sendToTokens(
      deviceTokens.map((t) => t.token),
      { title: dto.title, body: dto.body },
    );
    await this.pruneInvalidTokens(result.invalidTokens);

    return {
      usersNotified: users.length,
      // How many devices we actually attempted / reached. usersNotified counts
      // stored in-app notifications; these count real push delivery so the
      // admin can tell when almost no one has a registered device.
      deviceCount: deviceTokens.length,
      pushSuccessCount: result.successCount,
      pushFailureCount: result.failureCount,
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
