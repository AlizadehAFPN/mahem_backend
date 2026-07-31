import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { JwtConfig, OtpConfig } from '../config/configuration';
import { Role } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { generateOtpCode, sha256 } from './auth.util';
import { JwtPayload } from './interfaces/jwt-payload.interface';

const MAX_OTP_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  private readonly otpConfig: OtpConfig;
  private readonly jwtConfig: JwtConfig;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    configService: ConfigService,
  ) {
    this.otpConfig = configService.getOrThrow<OtpConfig>('otp');
    this.jwtConfig = configService.getOrThrow<JwtConfig>('jwt');
  }

  // Lets the app's sign-up screen say "you already have an account, sign in
  // instead" before an SMS is sent, rather than after — verifyOtp upserts on
  // `mobile`, so on its own it can't tell the two cases apart.
  //
  // Advisory only for `username`: unlike `mobile` there is no unique index
  // behind it, so two people submitting the same name at the same moment can
  // both be told it's free. It is a nicer error message, not a constraint.
  async checkAvailability({
    mobile,
    username,
  }: {
    mobile?: string;
    username?: string;
  }) {
    const [mobileOwner, usernameOwner] = await Promise.all([
      mobile
        ? this.prisma.user.findUnique({
            where: { mobile },
            select: { id: true },
          })
        : null,
      username
        ? this.prisma.user.findFirst({
            // Case-insensitive: "Ali" and "ali" are the same display name to
            // everyone reading it, so treat them as taken by each other.
            where: { username: { equals: username, mode: 'insensitive' } },
            select: { id: true },
          })
        : null,
    ]);

    return {
      mobileTaken: !!mobileOwner,
      usernameTaken: !!usernameOwner,
    };
  }

  async requestOtp(mobile: string) {
    const code = generateOtpCode(this.otpConfig.codeLength);
    const expiresAt = new Date(Date.now() + this.otpConfig.ttlSeconds * 1000);

    await this.prisma.otpCode.create({
      data: { mobile, code: sha256(code), expiresAt },
    });

    // TODO: integrate a real SMS provider once OTP_MOCK=false; for now the
    // code is returned directly so the mock flow is testable end-to-end.
    return {
      mobile,
      expiresInSeconds: this.otpConfig.ttlSeconds,
      ...(this.otpConfig.mock ? { code } : {}),
    };
  }

  async verifyOtp(mobile: string, code: string) {
    const otpRecord = await this.prisma.otpCode.findFirst({
      where: { mobile, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord || otpRecord.expiresAt < new Date()) {
      throw new UnauthorizedException('OTP code has expired or does not exist');
    }

    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      throw new UnauthorizedException('Too many attempts, request a new code');
    }

    if (sha256(code) !== otpRecord.code) {
      await this.prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException('Invalid OTP code');
    }

    await this.prisma.otpCode.update({
      where: { id: otpRecord.id },
      data: { consumedAt: new Date() },
    });

    const user = await this.prisma.user.upsert({
      where: { mobile },
      update: {},
      create: { mobile },
    });

    return this.issueTokens(user.id, user.role);
  }

  async refresh(refreshToken: string) {
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.jwtConfig.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokenHash = sha256(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (
      !stored ||
      stored.revokedAt ||
      stored.expiresAt < new Date() ||
      stored.userId !== payload.sub
    ) {
      throw new UnauthorizedException('Refresh token is no longer valid');
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(payload.sub, payload.role);
  }

  async logout(refreshToken: string) {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async issueTokens(userId: string, role: Role) {
    const payload: JwtPayload = { sub: userId, role, jti: randomUUID() };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.jwtConfig.accessSecret,
        expiresIn: this.jwtConfig
          .accessExpiresIn as JwtSignOptions['expiresIn'],
      }),
      this.jwtService.signAsync(payload, {
        secret: this.jwtConfig.refreshSecret,
        expiresIn: this.jwtConfig
          .refreshExpiresIn as JwtSignOptions['expiresIn'],
      }),
    ]);

    const { exp } = this.jwtService.decode<JwtPayload & { exp: number }>(
      refreshToken,
    );

    await this.prisma.refreshToken.create({
      data: {
        tokenHash: sha256(refreshToken),
        userId,
        expiresAt: new Date(exp * 1000),
      },
    });

    return { accessToken, refreshToken };
  }
}
