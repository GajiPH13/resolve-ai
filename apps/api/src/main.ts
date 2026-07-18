import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { toNodeHandler } from 'better-auth/node';
import express from 'express';
import { AppModule } from './app.module.js';
import { auth } from './auth.js';
import { database, environment, redis } from './runtime.js';

async function bootstrap(): Promise<void> {
  await Promise.all([database.connect(), redis.connect()]);
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const server = app.getHttpAdapter().getInstance() as express.Express;
  server.all('/api/auth/{*splat}', toNodeHandler(auth));
  server.use(express.json({ limit: '1mb' }));
  app.enableCors({
    origin: environment.CORS_ORIGIN,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });
  app.enableShutdownHooks();
  const shutdown = async (): Promise<void> => {
    await Promise.allSettled([database.close(), redis.close()]);
  };
  process.once('SIGTERM', () => void app.close().then(shutdown));
  process.once('SIGINT', () => void app.close().then(shutdown));
  await app.listen(environment.API_PORT, '0.0.0.0');
}
void bootstrap();
