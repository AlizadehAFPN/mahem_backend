import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class UpdateStoreExpirySettingDto {
  @ApiProperty({
    example: 30,
    description:
      'Days a store subscription is extended by on each confirmed payment (initial or renewal).',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3650)
  expiryDays: number;
}
