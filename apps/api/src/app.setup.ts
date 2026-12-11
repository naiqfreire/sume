import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import { isCorsOriginAllowed } from './cors-origin.js';

export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService);
  const configuredOrigin =
    config.get<string>('WEB_ORIGIN') ?? 'http://localhost:3001';
  const isProduction = process.env.NODE_ENV === 'production';

  app.setGlobalPrefix('api/v1', { exclude: ['health'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.use(cookieParser());
  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      callback(
        null,
        isCorsOriginAllowed(origin, configuredOrigin, isProduction),
      );
    },
    credentials: true,
  });
}
