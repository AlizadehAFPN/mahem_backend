import { Module } from '@nestjs/common';
import { AdvertisementsModule } from '../advertisements/advertisements.module';
import { ChatModule } from '../chat/chat.module';
import { JobsModule } from '../jobs/jobs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PushModule } from '../push/push.module';
import { ReportsModule } from '../reports/reports.module';
import { StoresModule } from '../stores/stores.module';
import { UploadsModule } from '../uploads/uploads.module';
import { AdminAdExpirySettingsController } from './ad-expiry-settings/admin-ad-expiry-settings.controller';
import { AdminAdExpirySettingsService } from './ad-expiry-settings/admin-ad-expiry-settings.service';
import { AdminAdvertisementsController } from './advertisements/admin-advertisements.controller';
import { AdminAnalyticsController } from './analytics/admin-analytics.controller';
import { AdminAnalyticsService } from './analytics/admin-analytics.service';
import { AdminConversationsController } from './chat/admin-conversations.controller';
import { AdminDashboardController } from './dashboard/admin-dashboard.controller';
import { AdminDashboardService } from './dashboard/admin-dashboard.service';
import { AdminJobExpirySettingsController } from './job-expiry-settings/admin-job-expiry-settings.controller';
import { AdminJobExpirySettingsService } from './job-expiry-settings/admin-job-expiry-settings.service';
import { AdminJobsController } from './jobs/admin-jobs.controller';
import { AdminNotificationsController } from './notifications/admin-notifications.controller';
import { AdminNotificationsService } from './notifications/admin-notifications.service';
import { AdminReportsController } from './reports/admin-reports.controller';
import { AdminStoreExpirySettingsController } from './store-expiry-settings/admin-store-expiry-settings.controller';
import { AdminStoreExpirySettingsService } from './store-expiry-settings/admin-store-expiry-settings.service';
import { AdminStoresController } from './stores/admin-stores.controller';
import { AdminUsersController } from './users/admin-users.controller';
import { AdminUsersService } from './users/admin-users.service';

@Module({
  imports: [
    AdvertisementsModule,
    StoresModule,
    JobsModule,
    ReportsModule,
    ChatModule,
    NotificationsModule,
    PushModule,
    UploadsModule,
  ],
  controllers: [
    AdminAdvertisementsController,
    AdminStoresController,
    AdminJobsController,
    AdminReportsController,
    AdminConversationsController,
    AdminUsersController,
    AdminDashboardController,
    AdminAnalyticsController,
    AdminNotificationsController,
    AdminAdExpirySettingsController,
    AdminStoreExpirySettingsController,
    AdminJobExpirySettingsController,
  ],
  providers: [
    AdminUsersService,
    AdminDashboardService,
    AdminAnalyticsService,
    AdminNotificationsService,
    AdminAdExpirySettingsService,
    AdminStoreExpirySettingsService,
    AdminJobExpirySettingsService,
  ],
})
export class AdminModule {}
