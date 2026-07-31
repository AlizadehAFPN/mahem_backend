import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsOptional, IsString } from 'class-validator';

// The three user-generated listing kinds the report can slice by. Omit to
// aggregate across all of them ("همه"). Discounts posted under a storefront
// are ordinary Advertisements (see Advertisement.storeId), so they are
// already counted under 'advertisement' rather than a kind of their own.
export const ANALYTICS_TYPES = ['advertisement', 'store', 'job'] as const;
export type AnalyticsType = (typeof ANALYTICS_TYPES)[number];

export const ANALYTICS_GRANULARITIES = ['day', 'week', 'month'] as const;
export type AnalyticsGranularity = (typeof ANALYTICS_GRANULARITIES)[number];

export class AnalyticsOverviewDto {
  @ApiPropertyOptional({
    enum: ANALYTICS_TYPES,
    description: 'نوع آگهی؛ حذف شود یعنی همه انواع',
  })
  @IsOptional()
  @IsIn(ANALYTICS_TYPES)
  type?: AnalyticsType;

  @ApiPropertyOptional({ description: 'فیلتر شهر؛ حذف شود یعنی همه شهرها' })
  @IsOptional()
  @IsString()
  cityId?: string;

  @ApiPropertyOptional({
    description: 'شروع بازه (میلادی، YYYY-MM-DD یا ISO)؛ به وقت تهران تفسیر می‌شود',
  })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({
    description: 'پایان بازه (میلادی، YYYY-MM-DD یا ISO)؛ شامل کل آن روز',
  })
  @IsOptional()
  @IsISO8601()
  to?: string;

  @ApiPropertyOptional({ enum: ANALYTICS_GRANULARITIES, default: 'day' })
  @IsOptional()
  @IsIn(ANALYTICS_GRANULARITIES)
  granularity: AnalyticsGranularity = 'day';
}
