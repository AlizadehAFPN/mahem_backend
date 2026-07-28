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
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads/' });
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
