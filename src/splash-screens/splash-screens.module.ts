import { Module } from '@nestjs/common';
import { SplashScreensController } from './splash-screens.controller';
import { SplashScreensService } from './splash-screens.service';

@Module({
  controllers: [SplashScreensController],
  providers: [SplashScreensService],
})
export class SplashScreensModule {}
