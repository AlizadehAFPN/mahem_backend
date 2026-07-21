import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class RejectListingDto {
  @ApiProperty({ example: 'Photos are unrelated to the listing description.' })
  @IsString()
  @Length(3, 500)
  reason: string;
}
