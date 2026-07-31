import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateAppSettingDto {
  @ApiPropertyOptional({ description: 'متن صفحه «درباره ما»' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  aboutText?: string;

  @ApiPropertyOptional({ description: 'متن معرفی صفحه «تماس با ما»' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  contactText?: string;

  @ApiPropertyOptional({ description: 'آیدی/لینک تلگرام' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  telegram?: string;

  @ApiPropertyOptional({ description: 'آیدی اینستاگرام' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  instagram?: string;

  @ApiPropertyOptional({ description: 'آدرس ایمیل' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  email?: string;

  @ApiPropertyOptional({ description: 'شماره تماس/پشتیبانی' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string;
}
