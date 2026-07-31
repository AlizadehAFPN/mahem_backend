import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AdvertisementsModule } from './advertisements/advertisements.module';
import { AdminModule } from './admin/admin.module';
import { AppSettingsModule } from './app-settings/app-settings.module';
import { AttributeOptionsModule } from './attribute-options/attribute-options.module';
import { AuthModule } from './auth/auth.module';
import { BannersModule } from './banners/banners.module';
import { CategoriesModule } from './categories/categories.module';
import { ChatModule } from './chat/chat.module';
import { CitiesModule } from './cities/cities.module';
import configuration from './config/configuration';
import { validate } from './config/env.validation';
import { DeviceTokensModule } from './device-tokens/device-tokens.module';
import { DiscountAlertsModule } from './discount-alerts/discount-alerts.module';
import { JobsModule } from './jobs/jobs.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PrismaModule } from './prisma/prisma.module';
import { PushModule } from './push/push.module';
import { ReportsModule } from './reports/reports.module';
import { SplashScreensModule } from './splash-screens/splash-screens.module';
import { StoresModule } from './stores/stores.module';
import { UploadsModule } from './uploads/uploads.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate,
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    UsersModule,
    CitiesModule,
    CategoriesModule,
    AttributeOptionsModule,
    BannersModule,
    SplashScreensModule,
    AppSettingsModule,
    UploadsModule,
    AdvertisementsModule,
    StoresModule,
    JobsModule,
    ReportsModule,
    NotificationsModule,
    ChatModule,
    PushModule,
    DeviceTokensModule,
    DiscountAlertsModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
