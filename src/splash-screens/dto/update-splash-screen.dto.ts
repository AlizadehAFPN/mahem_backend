import { ApiProperty } from '@nestjs/swagger';
import { IsUrl } from 'class-validator';

// cityId is immutable after creation — only the image can be replaced.
export class UpdateSplashScreenDto {
  @ApiProperty()
  @IsUrl({ require_tld: false })
  imageUrl: string;
}
