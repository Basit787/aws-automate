import { type INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { toNodeHandler } from 'better-auth/node';
import express from 'express';
import { AppModule } from './app.module.js';
import { AuthService } from './auth/auth.service.js';
import { ApiExceptionFilter } from './common/filters/api-exception.filter.js';

export const configureApp = (app: INestApplication): INestApplication => {
  app.setGlobalPrefix('api');
  // Better Auth reads the raw body, so it is mounted before the JSON parser
  app
    .getHttpAdapter()
    .getInstance()
    .all('/api/auth/*splat', toNodeHandler(app.get(AuthService).auth));
  app.use(express.json({ limit: '5mb' }));
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new ApiExceptionFilter());
  return app;
};

const setupSwagger = (app: INestApplication) => {
  const config = new DocumentBuilder()
    .setTitle('aws-automate')
    .setVersion('1.0')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
};

const bootstrap = async () => {
  const app = configureApp(
    await NestFactory.create(AppModule, { bodyParser: false }),
  );
  setupSwagger(app);

  const config = app.get(ConfigService);
  const port = config.getOrThrow<number>('PORT');
  const host = config.getOrThrow<string>('HOST');

  await app.listen(port, host);
  new Logger('Bootstrap').log(
    `Listening on http://${host}:${port}/api (docs at /docs)`,
  );
};

// nest start runs `node dist/main`, so argv[1] can lack the .js extension
if (
  process.argv[1] &&
  import.meta.url ===
    new URL(`file://${process.argv[1].replace(/(\.js)?$/, '.js')}`).href
) {
  await bootstrap();
}
