import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length } from 'class-validator';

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
}
