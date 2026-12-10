import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getResolution, gridDisk, latLngToCell } from 'h3-js';
import request from 'supertest';
import type { Mock } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/common/prisma/prisma.service.js';
import { SampleStatus } from '../src/generated/prisma/enums.js';

process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.JWT_ACCESS_TTL = '15m';
process.env.JWT_REFRESH_TTL = '7d';

const CELL = latLngToCell(-6.0678, -49.902, 7);

type PrismaMock = {
  $queryRaw: Mock;
  user: { findUnique: Mock };
  soilSample: { groupBy: Mock };
};

const prismaMock = (): PrismaMock => ({
  $queryRaw: vi.fn().mockResolvedValue([{ version: '3.5 USE_GEOS=1' }]),
  user: { findUnique: vi.fn() },
  soilSample: { groupBy: vi.fn() },
});

const groupRow = (overrides: Record<string, unknown> = {}) => ({
  h3Index: CELL,
  _count: 2,
  _avg: {
    ph: 6.456,
    aluminum: 1.234,
    calcium: 10.006,
    magnesium: 2.346,
    potassium: 3.456,
    phosphorus: 4.564,
  },
  ...overrides,
});

const createApp = async (prisma: PrismaMock): Promise<INestApplication> => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .compile();

  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
};

const whereOf = (prisma: PrismaMock): Record<string, unknown> =>
  (prisma.soilSample.groupBy.mock.calls[0][0] as { where: Record<string, unknown> })
    .where;

describe('Observatory endpoints', () => {
  let app: INestApplication | undefined;
  let prisma: PrismaMock;

  beforeEach(async () => {
    prisma = prismaMock();
    app = await createApp(prisma);
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('is public and returns approved cells with a cache header', async () => {
    prisma.soilSample.groupBy.mockResolvedValue([groupRow()]);

    const response = await request(app!.getHttpServer())
      .get('/api/v1/observatory/h3')
      .expect(200);

    expect(response.headers['cache-control']).toBe('public, max-age=60');
    expect(response.body).toEqual({
      cells: [
        {
          h3Index: CELL,
          sampleCount: 2,
          averages: {
            ph: 6.46,
            aluminum: 1.23,
            calcium: 10.01,
            magnesium: 2.35,
            potassium: 3.46,
            phosphorus: 4.56,
          },
        },
      ],
    });
    expect(whereOf(prisma)).toEqual({ status: SampleStatus.APPROVED });
  });

  it('never leaks coordinates or farmer fields in the response', async () => {
    prisma.soilSample.groupBy.mockResolvedValue([
      groupRow({
        latitude: -6.0678,
        longitude: -49.902,
        reviewerNote: 'secret',
      }),
    ]);

    const response = await request(app!.getHttpServer())
      .get('/api/v1/observatory/h3')
      .expect(200);

    const serialized = JSON.stringify(response.body);
    expect(serialized).not.toMatch(/latitude|longitude|reviewerNote|farmer/i);
    expect(serialized).not.toContain('-6.0678');
    expect(serialized).not.toContain('-49.902');
  });

  it('filters by the ring around an H3 cell, defaulting to k=2', async () => {
    prisma.soilSample.groupBy.mockResolvedValue([]);

    await request(app!.getHttpServer())
      .get('/api/v1/observatory/h3')
      .query({ h3: CELL })
      .expect(200);

    expect(whereOf(prisma).h3Index).toEqual({
      in: gridDisk(CELL, 2),
    });
  });

  it('honours an explicit ring size', async () => {
    prisma.soilSample.groupBy.mockResolvedValue([]);

    await request(app!.getHttpServer())
      .get('/api/v1/observatory/h3')
      .query({ h3: CELL, k: 1 })
      .expect(200);

    expect(whereOf(prisma).h3Index).toEqual({
      in: gridDisk(CELL, 1),
    });
  });

  it('rejects k without an h3 cell', async () => {
    await request(app!.getHttpServer())
      .get('/api/v1/observatory/h3')
      .query({ k: 2 })
      .expect(400);

    expect(prisma.soilSample.groupBy).not.toHaveBeenCalled();
  });

  it('rejects an invalid h3 cell', async () => {
    await request(app!.getHttpServer())
      .get('/api/v1/observatory/h3')
      .query({ h3: 'not-a-cell' })
      .expect(400);

    expect(prisma.soilSample.groupBy).not.toHaveBeenCalled();
  });

  it('rejects an h3 cell below resolution 7', async () => {
    const coarseCell = latLngToCell(-6.0678, -49.902, 6);
    expect(getResolution(coarseCell)).toBe(6);

    await request(app!.getHttpServer())
      .get('/api/v1/observatory/h3')
      .query({ h3: coarseCell })
      .expect(400);

    expect(prisma.soilSample.groupBy).not.toHaveBeenCalled();
  });

  it('rejects a ring size outside 0-3', async () => {
    await request(app!.getHttpServer())
      .get('/api/v1/observatory/h3')
      .query({ h3: CELL, k: 4 })
      .expect(400);

    expect(prisma.soilSample.groupBy).not.toHaveBeenCalled();
  });

  it('applies pH and date filters', async () => {
    prisma.soilSample.groupBy.mockResolvedValue([]);

    await request(app!.getHttpServer())
      .get('/api/v1/observatory/h3')
      .query({
        phMin: 5.5,
        phMax: 7,
        from: '2026-12-01',
        to: '2026-12-10',
      })
      .expect(200);

    expect(whereOf(prisma).ph).toEqual({ gte: 5.5, lte: 7 });
    expect(whereOf(prisma).collectedAt).toEqual({
      gte: new Date('2026-12-01T00:00:00.000Z'),
      lt: new Date('2026-12-11T00:00:00.000Z'),
    });
  });

  it('rejects an inverted pH range', async () => {
    await request(app!.getHttpServer())
      .get('/api/v1/observatory/h3')
      .query({ phMin: 7, phMax: 5 })
      .expect(400);

    expect(prisma.soilSample.groupBy).not.toHaveBeenCalled();
  });

  it('rejects an inverted date range', async () => {
    await request(app!.getHttpServer())
      .get('/api/v1/observatory/h3')
      .query({ from: '2026-12-10', to: '2026-12-01' })
      .expect(400);

    expect(prisma.soilSample.groupBy).not.toHaveBeenCalled();
  });
});
