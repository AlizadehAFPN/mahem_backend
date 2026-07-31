import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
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
import { ListingStatus } from '../../generated/prisma/client';

// ARCHIVED is intentionally excluded here: it's only ever set by the ad
// expiry cron or a SUPER_ADMIN's dedicated /admin/advertisements/:id/archive
// (or /expiry) endpoint, never through the owner-facing update route.
const OWNER_SETTABLE_STATUSES = [
  ListingStatus.ACTIVE,
  ListingStatus.INACTIVE,
] as const;

export class UpdateAdvertisementDto {
  @ApiPropertyOptional({ example: 'iPhone 13 Pro, 256GB' })
  @IsOptional()
  @IsString()
  @Length(3, 120)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(10, 5000)
  description?: string;

  @ApiPropertyOptional()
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

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  cityId?: string;

  @ApiPropertyOptional({ enum: OWNER_SETTABLE_STATUSES })
  @IsOptional()
  @IsIn(OWNER_SETTABLE_STATUSES)
  status?: ListingStatus;
}
