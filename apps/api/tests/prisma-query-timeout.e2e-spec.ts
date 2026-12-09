import type { ConfigService } from '@nestjs/config';
import { PrismaService } from '../src/common/prisma/prisma.service.js';

const url = process.env.TEST_DATABASE_URL;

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

describe.skipIf(!url)('Prisma query timeout against a live database', () => {
  it('rejects instead of hanging when the server never answers', async () => {
    const prisma = new PrismaService(
      configWith({
        DATABASE_URL: url as string,
        DB_QUERY_TIMEOUT_MS: '500',
      }),
    );

    try {
      const startedAt = Date.now();
      await expect(prisma.$queryRawUnsafe('SELECT pg_sleep(3)')).rejects.toThrow();
      // The configured 500 ms query timeout must abort it long before the
      // three-second sleep finishes. Without query_timeout this takes ~3 s.
      expect(Date.now() - startedAt).toBeLessThan(2000);
    } finally {
      await prisma.$disconnect();
    }
  }, 10000);
});
