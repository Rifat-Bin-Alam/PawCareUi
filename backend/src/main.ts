import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import * as path from 'path';
import * as fs from 'fs';
import session = require('express-session');
import Database = require('better-sqlite3');
const SQLiteStoreFactory = require('better-sqlite3-session-store');
import { AppModule } from './app.module';

const SQLiteStore = SQLiteStoreFactory(session);

async function bootstrap(): Promise<void> {
  const sessionSecret =
    process.env.SESSION_SECRET ||
    process.env.JWT_SECRET ||
    'pawcarehub-dev-session-secret-change-in-production';

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['log', 'error', 'warn', 'debug', 'verbose'],
  });

  const uploadsDir = path.join(process.cwd(), 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.useStaticAssets(uploadsDir, { prefix: '/uploads/' });

  const dbPath = process.env.DATABASE_PATH || 'pawcarehub.sqlite';
  const sessionDatabase = new Database(dbPath);

  const allowedOrigins = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
  ];

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      if (
        process.env.NODE_ENV !== 'production' &&
        /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(
          origin,
        )
      ) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} not allowed by CORS`), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.use(
    session({
      name: 'pawcarehub.sid',
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      store: new SQLiteStore({
        client: sessionDatabase,
        expired: {
          clear: true,
          intervalMs: 15 * 60 * 1000,
        },
      }),
      cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 24,
      },
    }),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = Number(process.env.PORT) || 3001;
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  await app.listen(port, '127.0.0.1');

  console.log(`PawCare Hub API (REST backend) running at http://127.0.0.1:${port}`);
  console.log(`Open PawCare Hub Web App in browser: ${frontendUrl}`);
}

bootstrap().catch((error: unknown) => {
  console.error('Failed to start PawCare Hub API:', error);
  process.exitCode = 1;
});
