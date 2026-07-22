import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export class RateAdvertisementDto {
  @ApiProperty({ example: 4, description: 'Moon rating, 1..5.' })
  @IsInt()
  @Min(1)
  @Max(5)
  value: number;
}
