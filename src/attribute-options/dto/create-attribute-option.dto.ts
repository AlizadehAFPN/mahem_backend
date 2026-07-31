import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';

export class CreateAttributeOptionDto {
  @ApiProperty({
    example: 'brand',
    description: 'Form field this option belongs to',
  })
  @IsString()
  @Length(1, 60)
  groupKey: string;

  @ApiProperty({ example: 'پژو' })
  @IsString()
  @Length(1, 120)
  label: string;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
