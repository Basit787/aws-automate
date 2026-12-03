import './load-env.js';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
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
  app.getHttpAdapter().getInstance().all('/api/auth/*splat', toNodeHandler(app.get(AuthService).auth));
  app.use(express.json({ limit: '5mb' }));
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new ApiExceptionFilter());
  return app;
};

const bootstrap = async () => {
  const app = configureApp(await NestFactory.create(AppModule, { bodyParser: false, logger: ['error', 'warn', 'log'] }));
  const document = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('aws-automate').setVersion('1.0').build());
  SwaggerModule.setup('docs', app, document);
  const port = Number(process.env.PORT ?? 3001);
  const host = process.env.HOST ?? '127.0.0.1';
  await app.listen(port, host);
  console.log(`aws-automate server listening on http://${host}:${port}/api (docs at /docs)`);
};

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  await bootstrap();
}
