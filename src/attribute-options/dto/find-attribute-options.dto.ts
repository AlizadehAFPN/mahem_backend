import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class FindAttributeOptionsDto {
  @ApiPropertyOptional({ example: 'brand' })
  @IsOptional()
  @IsString()
  groupKey?: string;
}
