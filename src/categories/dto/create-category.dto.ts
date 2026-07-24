import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Min,
} from 'class-validator';
import { CategoryType } from '../../generated/prisma/client';

export class CreateCategoryDto {
  @ApiProperty({ example: 'Electronics' })
  @IsString()
  @Length(2, 120)
  name: string;

  @ApiProperty({ example: 'electronics' })
  @IsString()
  @Length(2, 200)
  slug: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  icon?: string;

  @ApiPropertyOptional({
    example: '#E53935',
    description: 'Hex color for this category\'s map pins (#RGB or #RRGGBB).',
  })
  @IsOptional()
  @IsString()
  @Matches(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, {
    message: 'color must be a hex color like #E53935',
  })
  color?: string;

  @ApiPropertyOptional({ enum: CategoryType, default: CategoryType.GENERAL })
  @IsOptional()
  @IsEnum(CategoryType)
  type?: CategoryType;

  @ApiPropertyOptional({
    default: 0,
    description: 'Display order among sibling categories (lower first).',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  parentId?: string;
}
