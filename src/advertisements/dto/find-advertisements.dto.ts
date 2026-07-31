import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { ListingStatus } from '../../generated/prisma/client';

export enum AdvertisementSort {
  NEW = 'new',
  OLD = 'old',
  PRICE_ASC = 'price_asc',
  PRICE_DESC = 'price_desc',
  MOST_VIEWED = 'most_viewed',
  // Nearest-first; only meaningful when lat & lng are supplied.
  DISTANCE = 'distance',
}

export class FindAdvertisementsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({
    description:
      'Matches advertisements whose category is a direct child of this category (e.g. all تخفیف‌یاب subcategories at once) rather than one exact category.',
  })
  @IsOptional()
  @IsUUID()
  parentCategoryId?: string;

  @ApiPropertyOptional({
    description:
      'Opposite of parentCategoryId — excludes advertisements whose category is a child of any of these categories, comma-separated for multiple (e.g. the general listing excluding both تخفیف‌یاب and استخدامی).',
    type: [String],
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.split(',').filter(Boolean) : value,
  )
  @IsArray()
  @IsUUID('4', { each: true })
  excludeParentCategoryId?: string[];

  @ApiPropertyOptional({
    description:
      'Matches advertisements whose category is any of these ids — comma-separated in the query string. For browsing an entire multi-level branch at once (e.g. every leaf category under املاک), since ads are only ever tagged with leaf categories, never an intermediate one.',
    type: [String],
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.split(',').filter(Boolean) : value,
  )
  @IsArray()
  @IsUUID('4', { each: true })
  categoryIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  cityId?: string;

  @ApiPropertyOptional({
    description: 'Only advertisements posted under this تخفیف‌یاب storefront.',
  })
  @IsOptional()
  @IsUUID()
  storeId?: string;

  @ApiPropertyOptional({
    example: 35.6892,
    description:
      'Center latitude for a "near me" search; must be paired with lng. When both are present, results are annotated with distanceKm and (unless another sort is given) ordered nearest-first.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @ApiPropertyOptional({ example: 51.389 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  @ApiPropertyOptional({
    example: 5,
    description:
      'Maximum distance in kilometers from lat/lng. Ignored unless lat & lng are both supplied.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  radiusKm?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: ListingStatus })
  @IsOptional()
  @IsEnum(ListingStatus)
  status?: ListingStatus;

  @ApiPropertyOptional({ enum: AdvertisementSort })
  @IsOptional()
  @IsEnum(AdvertisementSort)
  sort?: AdvertisementSort;

  @ApiPropertyOptional({
    description: 'Only return advertisements that have at least one image',
  })
  @IsOptional()
  // `Type(() => Boolean)` would coerce the string "false" to `true` (any
  // non-empty string is truthy) — transform explicitly instead.
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  onlyImages?: boolean;

  // --- Category-specific attribute filters (see EstateForm/CarForm/
  // CommonForm in the mobile app — these all live in Advertisement.attributes,
  // a free-form JSON blob with no dedicated columns, so each is matched via a
  // Prisma JSON path filter (see AdvertisementsService.buildWhere). Numeric
  // ranges only match ads whose attribute was stored as a JSON number, not a
  // string — the mobile forms send these as Number(...) precisely so this
  // works; ads created before that fix simply won't match a range filter.

  @ApiPropertyOptional({
    description: 'املاک: تعداد اتاق (exact label match, e.g. "دو")',
  })
  @IsOptional()
  @IsString()
  rooms?: string;

  @ApiPropertyOptional({ description: 'املاک: حداقل متراژ (متر مربع)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minArea?: number;

  @ApiPropertyOptional({ description: 'املاک: حداکثر متراژ (متر مربع)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxArea?: number;

  @ApiPropertyOptional({
    description:
      'حداقل سال ساخت/تولید — املاک (سن بنا) و وسایل نقلیه (سال تولید) هر دو روی همین کلید (product_year) ذخیره می‌شوند.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  minProductYear?: number;

  @ApiPropertyOptional({ description: 'حداکثر سال ساخت/تولید' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  maxProductYear?: number;

  @ApiPropertyOptional({ description: 'وسایل نقلیه: حداقل کارکرد (کیلومتر)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minOperationAmount?: number;

  @ApiPropertyOptional({ description: 'وسایل نقلیه: حداکثر کارکرد (کیلومتر)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxOperationAmount?: number;

  @ApiPropertyOptional({ description: 'املاک (رهن و اجاره): حداقل رهن' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minRehn?: number;

  @ApiPropertyOptional({ description: 'املاک (رهن و اجاره): حداکثر رهن' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxRehn?: number;

  @ApiPropertyOptional({ description: 'املاک (رهن و اجاره): حداقل اجاره' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minEjare?: number;

  @ApiPropertyOptional({ description: 'املاک (رهن و اجاره): حداکثر اجاره' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxEjare?: number;

  @ApiPropertyOptional({
    description:
      'نوع آگهی‌دهنده — شخصی وقتی true، مشاور املاک/شرکتی وقتی false (attributes.by_person در املاک و وسایل نقلیه).',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  isPersonalSeller?: boolean;

  @ApiPropertyOptional({ description: 'املاک: حومه شهر (attributes.suburbs)' })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  hasSuburb?: boolean;

  @ApiPropertyOptional({ description: 'وسایل نقلیه: برند (exact label match)' })
  @IsOptional()
  @IsString()
  brand?: string;

  @ApiPropertyOptional({
    description:
      'نوع آگهی (فروشی/اجاره‌ای/درخواستی — attributes.ad_type، مشترک بین همه‌ی دسته‌ها)',
  })
  @IsOptional()
  @IsString()
  adType?: string;

  @ApiPropertyOptional({
    description: 'استخدامی: نوع قرارداد (exact label match)',
  })
  @IsOptional()
  @IsString()
  contractType?: string;

  @ApiPropertyOptional({
    description: 'استخدامی: میزان تحصیلات (exact label match)',
  })
  @IsOptional()
  @IsString()
  education?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}
