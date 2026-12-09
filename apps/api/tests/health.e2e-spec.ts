import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { Mock } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/common/prisma/prisma.service.js';

const createApp = async (queryRaw: Mock): Promise<INestApplication> => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue({ $queryRaw: queryRaw })
    .compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
};

describe('GET /health', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('returns 200 and the PostGIS version when the database is up', async () => {
    app = await createApp(vi.fn().mockResolvedValue([{ version: '3.5 USE_GEOS=1' }]));

    const response = await request(app.getHttpServer()).get('/health').expect(200);

    expect(response.body).toEqual({
      status: 'ok',
      database: { status: 'up', postgis: '3.5 USE_GEOS=1' },
      timestamp: expect.any(String),
    });
  });

  it('returns 503 when the database is unreachable', async () => {
    app = await createApp(vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));

    const response = await request(app.getHttpServer()).get('/health').expect(503);

    expect(response.body).toEqual({
      status: 'error',
      database: { status: 'down' },
      timestamp: expect.any(String),
    });
  });
});
