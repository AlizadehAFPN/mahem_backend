import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601 } from 'class-validator';

export class SetAdvertisementExpiryDto {
  @ApiProperty({ example: '2026-12-31T00:00:00.000Z' })
  @IsISO8601()
  expiresAt: string;
}
