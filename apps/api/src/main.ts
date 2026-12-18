import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });

  // Security headers (CSP left to defaults; this is a JSON API).
  app.use(helmet());

  // Body-size limit: 2 MB globally (down from 15 MB). Ingest batches of up to 200 full
  // trial records measured ~1.1 MB at most on the TREC CT 2021 pool, so 2 MB also
  // covers /trials/ingest. Override with JSON_BODY_LIMIT if larger batches are needed.
  app.useBodyParser('json', { limit: process.env.JSON_BODY_LIMIT || '2mb' });
  app.useBodyParser('urlencoded', { limit: '2mb', extended: true });

  // Only allow browser calls from configured web origins.
  const corsOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.enableCors({ origin: corsOrigins });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Close the pg pool cleanly on SIGTERM/SIGINT (Docker stop, Kubernetes rollout).
  app.enableShutdownHooks();

  const port = Number(process.env.PORT || 4000);
  await app.listen(port, '0.0.0.0');
  new Logger('Bootstrap').log(
    `Protocol Clarifier API listening on http://0.0.0.0:${port} (CORS origins: ${corsOrigins.join(', ')})`,
  );
}

bootstrap();
