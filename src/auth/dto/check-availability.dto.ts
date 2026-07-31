import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches } from 'class-validator';

export class CheckAvailabilityDto {
  @ApiPropertyOptional({ example: '09123456789' })
  @IsOptional()
  @IsString()
  @Matches(/^09\d{9}$/, {
    message: 'mobile must be a valid Iranian mobile number',
  })
  mobile?: string;

  // Same bounds as PATCH /users/me, so a name that would be rejected on save
  // isn't reported as available here.
  @ApiPropertyOptional({ example: 'ali' })
  @IsOptional()
  @IsString()
  @Length(3, 32)
  username?: string;
}
