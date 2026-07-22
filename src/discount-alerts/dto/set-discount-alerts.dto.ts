import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID } from 'class-validator';

export class SetDiscountAlertsDto {
  @ApiProperty({
    type: [String],
    description:
      'The complete set of تخفیف‌یاب category ids the user wants nearby-discount push alerts for. Replaces any previous selection; send [] to turn all alerts off.',
  })
  @IsArray()
  @IsUUID('4', { each: true })
  categoryIds: string[];
}
