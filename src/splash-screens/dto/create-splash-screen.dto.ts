import { ApiProperty } from '@nestjs/swagger';
import { IsUrl, IsUUID } from 'class-validator';

export class CreateSplashScreenDto {
  @ApiProperty()
  @IsUUID()
  cityId: string;

  @ApiProperty()
  @IsUrl({ require_tld: false })
  imageUrl: string;
}
