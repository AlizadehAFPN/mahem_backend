import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';

// Device metadata is cosmetic — it only feeds the admin panel's device list.
// Rejecting the request when a value is too long would cost the user their push
// token, so oversized values are trimmed to fit instead. Real-world offender:
// expo-device's `osName` returns Build.VERSION.BASE_OS on Android, which most
// OEM ROMs fill with the whole build fingerprint.
const truncate = (max: number) =>
  Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim().slice(0, max);
    // Collapse empties to undefined so @Length's minimum doesn't reject them.
    return trimmed.length ? trimmed : undefined;
  });

export class RegisterDeviceTokenDto {
  @ApiProperty({ description: 'FCM registration token for this device.' })
  @IsString()
  @Length(1, 4096)
  token: string;

  @ApiPropertyOptional({ enum: ['ios', 'android'] })
  @IsOptional()
  @IsIn(['ios', 'android'])
  platform?: string;

  // Optional, best-effort device metadata for the admin device list. Old app
  // builds simply omit these.
  @ApiPropertyOptional({ description: "Device name, e.g. \"Farzad's iPhone\"." })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  @truncate(200)
  deviceName?: string;

  @ApiPropertyOptional({ description: 'Device model, e.g. "iPhone 13".' })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  @truncate(200)
  deviceModel?: string;

  @ApiPropertyOptional({ description: 'OS name, e.g. "iOS" / "Android".' })
  @IsOptional()
  @IsString()
  @Length(1, 50)
  @truncate(50)
  osName?: string;

  @ApiPropertyOptional({ description: 'OS version, e.g. "16.4".' })
  @IsOptional()
  @IsString()
  @Length(1, 50)
  @truncate(50)
  osVersion?: string;

  @ApiPropertyOptional({ description: 'App version, e.g. "1.2.0".' })
  @IsOptional()
  @IsString()
  @Length(1, 50)
  @truncate(50)
  appVersion?: string;
}
