import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class UpdateAlertRadiusDto {
  @ApiProperty({
    example: 5,
    description: 'Radius in km for nearby-discount push alerts (1..100).',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  alertRadiusKm: number;
}
