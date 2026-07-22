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
    return this.prisma.deviceToken.upsert({
      where: { token: dto.token },
      create: { token: dto.token, platform: dto.platform, userId },
      update: { userId, platform: dto.platform },
    });
  }

  async unregister(userId: string, token: string) {
    // Scope to the owner so a user can only drop their own token.
    await this.prisma.deviceToken.deleteMany({ where: { token, userId } });
  }
}
