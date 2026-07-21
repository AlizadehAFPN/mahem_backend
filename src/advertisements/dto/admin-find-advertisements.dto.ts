import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { ApprovalStatus } from '../../generated/prisma/client';
import { FindAdvertisementsDto } from './find-advertisements.dto';

export class AdminFindAdvertisementsDto extends FindAdvertisementsDto {
  @ApiPropertyOptional({ enum: ApprovalStatus })
  @IsOptional()
  @IsEnum(ApprovalStatus)
  approvalStatus?: ApprovalStatus;
}
