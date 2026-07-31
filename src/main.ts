import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { join } from 'node:path';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { AppConfig } from './config/configuration';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const appConfig = app.get(ConfigService).getOrThrow<AppConfig>('app');

  // crossOriginResourcePolicy relaxed to 'cross-origin': uploaded images are
  // served here but rendered by other origins (RN app, admin panel), and
  // helmet's 'same-origin' default would make browsers block those <img> loads.
  //
  // upgrade-insecure-requests is dropped because this deployment is served over
  // plain HTTP: the directive makes browsers rewrite Swagger UI's own asset URLs
  // to https://<host>:3000/..., where nothing is listening, leaving a blank page.
  // Restore it once the API sits behind TLS.
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: { 'upgrade-insecure-requests': null },
      },
    }),
  );
  // Uploaded files are named after a randomUUID (see UploadsService), so a
  // given URL's bytes never change — replacing an image always produces a new
  // filename. That makes them safe to cache immutably, and the app depends on
  // it: without a far-future max-age, express.static's default (maxAge 0 +
  // ETag) forces a revalidation round-trip before any cached image can be
  // painted, so the per-city splash screen couldn't render from disk on the
  // very first frame of a cold launch.
  app.useStaticAssets(join(process.cwd(), 'uploads'), {
    prefix: '/uploads/',
    maxAge: '365d',
    immutable: true,
  });
  app.setGlobalPrefix(appConfig.apiPrefix);
  app.enableCors({
    origin:
      appConfig.corsOrigin === '*' ? true : appConfig.corsOrigin.split(','),
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Mahem API')
    .setDescription('API documentation for the Mahem classifieds platform')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document);

  await app.listen(appConfig.port);
}
bootstrap();
