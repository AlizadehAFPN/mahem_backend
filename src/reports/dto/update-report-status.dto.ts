import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { ReportStatus } from '../../generated/prisma/client';

export class UpdateReportStatusDto {
  @ApiProperty({ enum: [ReportStatus.REVIEWED, ReportStatus.DISMISSED] })
  @IsIn([ReportStatus.REVIEWED, ReportStatus.DISMISSED])
  status: typeof ReportStatus.REVIEWED | typeof ReportStatus.DISMISSED;
}
