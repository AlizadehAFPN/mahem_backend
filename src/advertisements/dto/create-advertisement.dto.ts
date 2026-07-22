import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

export class CreateAdvertisementDto {
  @ApiProperty({ example: 'iPhone 13 Pro, 256GB' })
  @IsString()
  @Length(3, 120)
  title: string;

  @ApiProperty({ example: 'Barely used, comes with original box and charger.' })
  @IsString()
  @Length(10, 5000)
  description: string;

  @ApiPropertyOptional({ example: 25000000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUrl({ require_tld: false }, { each: true })
  images?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contactInfo?: string;

  @ApiPropertyOptional({ example: 35.6892 })
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @ApiPropertyOptional({ example: 51.389 })
  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  @ApiPropertyOptional({
    description:
      'Category-specific extra fields (e.g. brand/year/mileage for vehicles, area/floor/elevator/parking for real estate).',
    type: 'object',
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  attributes?: Record<string, any>;

  @ApiProperty()
  @IsUUID()
  categoryId: string;

  @ApiProperty()
  @IsUUID()
  cityId: string;

  @ApiPropertyOptional({
    description:
      'تخفیف‌یاب storefront this ad is posted under; must belong to the current user (see StoresService.assertOwnership in create()).',
  })
  @IsOptional()
  @IsUUID()
  storeId?: string;
}
