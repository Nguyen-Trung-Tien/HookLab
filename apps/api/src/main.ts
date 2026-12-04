import 'reflect-metadata';
import { Logger, RequestMethod } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import type { FastifyRequest } from 'fastify';
import { AppModule } from './app.module';
import { GlobalHttpExceptionFilter } from './common/filters/global-http-exception.filter';
import { env } from './config/env';

export interface RawBodyFastifyRequest extends FastifyRequest {
  rawBody?: string;
}

const MAX_BODY_BYTES = 1_048_576; // 1MB

async function bootstrap(): Promise<void> {
  const adapter = new FastifyAdapter({
    bodyLimit: MAX_BODY_BYTES,
    trustProxy: true,
  });

  const fastify = adapter.getInstance();

  // Preserve raw body for /m/:slug/* and avoid rejecting malformed JSON on ingest
  fastify.removeContentTypeParser('application/json');
  fastify.addContentTypeParser(
    'application/json',
    { parseAs: 'buffer', bodyLimit: MAX_BODY_BYTES },
    (req: RawBodyFastifyRequest, body: Buffer, done) => {
      const raw = body.toString('utf8');
      req.rawBody = raw;

      if (raw.length === 0) {
        done(null, undefined);
        return;
      }

      try {
        done(null, JSON.parse(raw) as unknown);
      } catch (err) {
        if (req.url.startsWith('/m/')) {
          done(null, null);
        } else {
          const syntaxErr = err instanceof Error ? err : new Error('Invalid JSON');
          done(Object.assign(syntaxErr, { statusCode: 400 }), undefined);
        }
      }
    },
  );

  fastify.addContentTypeParser(
    '*',
    { parseAs: 'buffer', bodyLimit: MAX_BODY_BYTES },
    (req: RawBodyFastifyRequest, body: Buffer, done) => {
      const raw = body.toString('utf8');
      req.rawBody = raw;
      done(null, raw);
    },
  );

  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter, {
    bodyParser: false,
  });

  app.setGlobalPrefix('api', {
    exclude: [
      { path: 'm/:slug', method: RequestMethod.ALL },
      { path: 'm/:slug/{*path}', method: RequestMethod.ALL },
    ],
  });
  app.useGlobalFilters(new GlobalHttpExceptionFilter());

  const allowedOrigins = env.ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} is not allowed by CORS`), false);
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'x-demo-role', 'x-workspace-id'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  app.enableShutdownHooks();

  await app.listen(env.PORT, '0.0.0.0');
  const logger = new Logger('Bootstrap');
  logger.log(`HookLab API listening on http://0.0.0.0:${env.PORT}/api`);
}

bootstrap().catch((err: unknown) => {
  console.error('❌ Failed to bootstrap HookLab API:', err);
  process.exit(1);
});
