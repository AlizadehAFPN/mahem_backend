import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class UpdateAdExpirySettingDto {
  @ApiProperty({
    example: 30,
    description:
      'Days a newly-created advertisement stays ACTIVE before auto-archiving.',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3650)
  expiryDays: number;
}
