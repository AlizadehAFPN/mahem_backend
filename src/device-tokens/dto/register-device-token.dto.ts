import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';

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
  deviceName?: string;

  @ApiPropertyOptional({ description: 'Device model, e.g. "iPhone 13".' })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  deviceModel?: string;

  @ApiPropertyOptional({ description: 'OS name, e.g. "iOS" / "Android".' })
  @IsOptional()
  @IsString()
  @Length(1, 50)
  osName?: string;

  @ApiPropertyOptional({ description: 'OS version, e.g. "16.4".' })
  @IsOptional()
  @IsString()
  @Length(1, 50)
  osVersion?: string;

  @ApiPropertyOptional({ description: 'App version, e.g. "1.2.0".' })
  @IsOptional()
  @IsString()
  @Length(1, 50)
  appVersion?: string;
}
