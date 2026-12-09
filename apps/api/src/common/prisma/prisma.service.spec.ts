import type { ConfigService } from '@nestjs/config';
import { createPrismaPoolConfig } from './prisma.service.js';

const configWith = (values: Record<string, string>): ConfigService =>
  ({
    get: (key: string) => values[key],
    getOrThrow: (key: string) => {
      const value = values[key];
      if (value === undefined) {
        throw new Error(`Missing ${key}`);
      }
      return value;
    },
  }) as unknown as ConfigService;

describe('createPrismaPoolConfig', () => {
  it('bounds query execution so a stalled connection cannot hang /health', () => {
    const pool = createPrismaPoolConfig(
      configWith({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
        DB_QUERY_TIMEOUT_MS: '250',
      }),
    );

    expect(pool.query_timeout).toBe(250);
    expect(pool.statement_timeout).toBe(250);
    expect(pool.connectionTimeoutMillis).toBe(5000);
  });

  it('defaults to five seconds when DB_QUERY_TIMEOUT_MS is absent', () => {
    const pool = createPrismaPoolConfig(
      configWith({ DATABASE_URL: 'postgresql://user:pass@localhost:5432/db' }),
    );

    expect(pool.query_timeout).toBe(5000);
    expect(pool.statement_timeout).toBe(5000);
  });
});
