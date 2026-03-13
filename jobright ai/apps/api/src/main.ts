import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter()
  );

  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableCors({ origin: '*', methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] });

  const port = Number(process.env.PORT) || 3001;
  // Bind on IPv6 wildcard so localhost works whether it resolves to ::1 or 127.0.0.1.
  const host = process.env.HOST || '::';
  await app.listen({ port, host });
  console.log(`API listening on http://localhost:${port}/api`);
}

void bootstrap();
