import { ServiceUnavailableException } from '@nestjs/common';
import type { Mock } from 'vitest';
import type { PrismaService } from '../../common/prisma/prisma.service.js';
import { HealthService } from './health.service.js';

const prismaWith = (queryRaw: Mock): PrismaService =>
  ({ $queryRaw: queryRaw }) as unknown as PrismaService;

describe('HealthService', () => {
  it('reports ok with the PostGIS version when the query succeeds', async () => {
    const service = new HealthService(
      prismaWith(vi.fn().mockResolvedValue([{ version: '3.5 USE_GEOS=1' }])),
    );

    const result = await service.check();

    expect(result).toEqual({
      status: 'ok',
      database: { status: 'up', postgis: '3.5 USE_GEOS=1' },
      timestamp: expect.any(String),
    });
    expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
  });

  it('reports down when the query rejects, including timeouts', async () => {
    const service = new HealthService(
      prismaWith(vi.fn().mockRejectedValue(new Error('connection timed out'))),
    );

    await expect(service.check()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('reports down when the PostGIS version is missing', async () => {
    const service = new HealthService(prismaWith(vi.fn().mockResolvedValue([])));

    await expect(service.check()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('reports down when the PostGIS version is empty', async () => {
    const service = new HealthService(
      prismaWith(vi.fn().mockResolvedValue([{ version: '' }])),
    );

    await expect(service.check()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
