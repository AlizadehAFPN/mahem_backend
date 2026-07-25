import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDeviceTokenDto } from './dto/register-device-token.dto';

@Injectable()
export class DeviceTokensService {
  constructor(private readonly prisma: PrismaService) {}

  // Registers (or re-points) an FCM token to the current user. A token is
  // unique across the table — the same physical device signing in as a
  // different user should move the token, not duplicate it.
  async register(userId: string, dto: RegisterDeviceTokenDto) {
    const meta = {
      platform: dto.platform,
      deviceName: dto.deviceName,
      deviceModel: dto.deviceModel,
      osName: dto.osName,
      osVersion: dto.osVersion,
      appVersion: dto.appVersion,
    };
    return this.prisma.deviceToken.upsert({
      where: { token: dto.token },
      create: { token: dto.token, userId, ...meta },
      // Re-point the token to this user and refresh its metadata. updatedAt
      // auto-bumps, so it doubles as the device's "last seen" timestamp.
      update: { userId, ...meta },
    });
  }

  async unregister(userId: string, token: string) {
    // Scope to the owner so a user can only drop their own token.
    await this.prisma.deviceToken.deleteMany({ where: { token, userId } });
  }
}
