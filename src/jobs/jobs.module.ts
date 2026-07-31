import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { JobExpiryCron } from './job-expiry.cron';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';

@Module({
  imports: [NotificationsModule],
  controllers: [JobsController],
  providers: [JobsService, JobExpiryCron],
  exports: [JobsService],
})
export class JobsModule {}
