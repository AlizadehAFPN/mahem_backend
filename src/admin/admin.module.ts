import { Module } from '@nestjs/common';
import { AdvertisementsModule } from '../advertisements/advertisements.module';
import { ChatModule } from '../chat/chat.module';
import { JobsModule } from '../jobs/jobs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PushModule } from '../push/push.module';
import { ReportsModule } from '../reports/reports.module';
import { StoreOffersModule } from '../store-offers/store-offers.module';
import { StoresModule } from '../stores/stores.module';
import { AdminAdvertisementsController } from './advertisements/admin-advertisements.controller';
import { AdminConversationsController } from './chat/admin-conversations.controller';
import { AdminDashboardController } from './dashboard/admin-dashboard.controller';
import { AdminDashboardService } from './dashboard/admin-dashboard.service';
import { AdminJobsController } from './jobs/admin-jobs.controller';
import { AdminNotificationsController } from './notifications/admin-notifications.controller';
import { AdminNotificationsService } from './notifications/admin-notifications.service';
import { AdminReportsController } from './reports/admin-reports.controller';
import { AdminStoreOffersController } from './store-offers/admin-store-offers.controller';
import { AdminStoresController } from './stores/admin-stores.controller';
import { AdminUsersController } from './users/admin-users.controller';
import { AdminUsersService } from './users/admin-users.service';

@Module({
  imports: [
    AdvertisementsModule,
    StoresModule,
    JobsModule,
    StoreOffersModule,
    ReportsModule,
    ChatModule,
    NotificationsModule,
    PushModule,
  ],
  controllers: [
    AdminAdvertisementsController,
    AdminStoresController,
    AdminJobsController,
    AdminStoreOffersController,
    AdminReportsController,
    AdminConversationsController,
    AdminUsersController,
    AdminDashboardController,
    AdminNotificationsController,
  ],
  providers: [AdminUsersService, AdminDashboardService, AdminNotificationsService],
})
export class AdminModule {}
