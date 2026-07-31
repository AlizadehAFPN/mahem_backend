import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, Length } from 'class-validator';

export class UpdateCityDto {
  @ApiPropertyOptional({ example: 'Tehran' })
  @IsOptional()
  @IsString()
  @Length(2, 64)
  name?: string;

  @ApiPropertyOptional({ example: 'tehran' })
  @IsOptional()
  @IsString()
  @Length(2, 64)
  slug?: string;

  @ApiPropertyOptional({ example: 35.6892 })
  @IsOptional()
  @IsNumber()
  lat?: number;

  @ApiPropertyOptional({ example: 51.389 })
  @IsOptional()
  @IsNumber()
  lng?: number;
}
