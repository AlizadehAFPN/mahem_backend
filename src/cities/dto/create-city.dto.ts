import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, Length } from 'class-validator';

export class CreateCityDto {
  @ApiProperty({ example: 'Tehran' })
  @IsString()
  @Length(2, 64)
  name: string;

  @ApiProperty({ example: 'tehran' })
  @IsString()
  @Length(2, 64)
  slug: string;

  // Town center, so the RN app's تخفیف‌یاب map can open directly on this
  // city instead of a hardcoded default.
  @ApiPropertyOptional({ example: 35.6892 })
  @IsOptional()
  @IsNumber()
  lat?: number;

  @ApiPropertyOptional({ example: 51.389 })
  @IsOptional()
  @IsNumber()
  lng?: number;
}
