import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
} from 'class-validator';
import { ListingStatus } from '../../generated/prisma/client';

// ARCHIVED is intentionally excluded here: a store auto-archives via
// StoreExpiryCron (see StoreExpirySetting) and can only come back to ACTIVE
// through renew() + an admin's confirmPayment — never through this
// owner-facing update route (see StoresService.assertNotArchivedStatusChange).
const STORE_STATUSES = [ListingStatus.ACTIVE, ListingStatus.INACTIVE] as const;

export class UpdateStoreDto {
  @ApiPropertyOptional({ example: 'Ali Electronics' })
  @IsOptional()
  @IsString()
  @Length(2, 120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 5000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 255)
  address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(5, 20)
  phone?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUrl({ require_tld: false }, { each: true })
  images?: string[];

  @ApiPropertyOptional({ description: 'Square storefront logo URL' })
  @IsOptional()
  @IsString()
  @IsUrl({ require_tld: false })
  logo?: string;

  @ApiPropertyOptional({ description: 'Wide cover/banner photo URL' })
  @IsOptional()
  @IsString()
  @IsUrl({ require_tld: false })
  banner?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  cityId?: string;

  @ApiPropertyOptional({ enum: STORE_STATUSES })
  @IsOptional()
  @IsIn(STORE_STATUSES)
  status?: ListingStatus;
}
