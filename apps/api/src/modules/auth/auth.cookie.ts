import type { ConfigService } from '@nestjs/config';
import type { CookieOptions } from 'express';

export const REFRESH_COOKIE = 'sume_refresh';
export const REFRESH_COOKIE_PATH = '/api/v1/auth';

export const refreshCookieOptions = (config: ConfigService): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: config.get<string>('NODE_ENV') === 'production',
  path: REFRESH_COOKIE_PATH,
  maxAge: 7 * 24 * 60 * 60 * 1000,
});
