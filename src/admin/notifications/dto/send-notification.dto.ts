import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class SendNotificationDto {
  @ApiProperty({ example: 'به‌روزرسانی مهم' })
  @IsString()
  @Length(1, 100)
  title: string;

  @ApiProperty({ example: 'متن پیام شما به کاربر' })
  @IsString()
  @Length(1, 1000)
  body: string;
}
