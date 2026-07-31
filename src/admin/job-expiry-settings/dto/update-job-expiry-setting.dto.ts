import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class UpdateJobExpirySettingDto {
  @ApiProperty({
    example: 30,
    description:
      'Days a newly-created job posting stays ACTIVE before auto-archiving, and the days a later renewal payment extends it by.',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3650)
  expiryDays: number;
}
