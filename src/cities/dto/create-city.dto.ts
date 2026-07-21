import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class CreateCityDto {
  @ApiProperty({ example: 'Tehran' })
  @IsString()
  @Length(2, 64)
  name: string;

  @ApiProperty({ example: 'tehran' })
  @IsString()
  @Length(2, 64)
  slug: string;
}
