import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configurarApp } from './app.setup';

async function iniciar(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configurarApp(app);
  app.enableShutdownHooks();
  const porta = Number(process.env.PORT ?? 3001);
  await app.listen(porta, '0.0.0.0');
  new Logger('Aprova Aí').log(`API em http://localhost:${porta} — Swagger em /docs`);
}

void iniciar();
