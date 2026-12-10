import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { Mock } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/common/prisma/prisma.service.js';
import { Role, SampleStatus } from '../src/generated/prisma/enums.js';

process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.JWT_ACCESS_TTL = '15m';
process.env.JWT_REFRESH_TTL = '7d';

const ACCESS_SECRET = 'test-access-secret';
const SAMPLE_ID = '8d2f4b6a-1c3e-4a5b-9c7d-0123456789ab';
const MISSING_ID = 'b3b6b1e2-5f2a-4c1d-9e8f-a1b2c3d4e5f6';

type PrismaMock = {
  $queryRaw: Mock;
  user: { findUnique: Mock };
  soilSample: {
    createMany: Mock;
    findMany: Mock;
    findUnique: Mock;
    findUniqueOrThrow: Mock;
    updateMany: Mock;
  };
};

const prismaMock = (): PrismaMock => ({
  $queryRaw: vi.fn().mockResolvedValue([{ version: '3.5 USE_GEOS=1' }]),
  user: { findUnique: vi.fn() },
  soilSample: {
    createMany: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    updateMany: vi.fn(),
  },
});

const storedSample = (overrides: Record<string, unknown> = {}) => ({
  id: SAMPLE_ID,
  clientSampleId: 'client-sample-1',
  ph: 5.5,
  aluminum: 0.4,
  calcium: 2.1,
  magnesium: 0.9,
  potassium: 0.3,
  phosphorus: 12,
  latitude: -6.0678,
  longitude: -49.902,
  h3Index: '87814ad30ffffff',
  status: SampleStatus.PENDING_VALIDATION,
  collectedAt: new Date('2026-12-01T10:00:00.000Z'),
  reviewedAt: null,
  reviewerNote: null,
  createdAt: new Date('2026-12-01T12:00:00.000Z'),
  updatedAt: new Date('2026-12-01T12:00:00.000Z'),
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

const authenticate = async (
  prisma: PrismaMock,
  role: Role = Role.FIELD_AGENT,
): Promise<string> => {
  prisma.user.findUnique.mockResolvedValue({
    id: 'user-1',
    email: 'agent@sume.local',
    passwordHash: '',
    role,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  return new JwtService().signAsync(
    { sub: 'user-1', role },
    { secret: ACCESS_SECRET },
  );
};

const validItem = {
  clientSampleId: 'client-sample-1',
  ph: 5.5,
  aluminum: 0.4,
  calcium: 2.1,
  magnesium: 0.9,
  potassium: 0.3,
  phosphorus: 12,
  latitude: -6.0678,
  longitude: -49.902,
  collectedAt: '2026-12-01T10:00:00.000Z',
};

const storedData = (overrides: Record<string, unknown> = {}) => ({
  ...validItem,
  collectedAt: new Date('2026-12-01T10:00:00.000Z'),
  h3Index: '87814ad30ffffff',
  status: SampleStatus.PENDING_VALIDATION,
  ...overrides,
});

describe('Samples endpoints', () => {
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

  it('rejects a batch without an access token', async () => {
    await request(app!.getHttpServer())
      .post('/api/v1/samples/batch')
      .send({ samples: [validItem] })
      .expect(401);

    expect(prisma.soilSample.createMany).not.toHaveBeenCalled();
  });

  it('ingests a batch as a field agent computing the H3 index', async () => {
    const token = await authenticate(prisma, Role.FIELD_AGENT);
    prisma.soilSample.createMany.mockResolvedValue({ count: 2 });

    const response = await request(app!.getHttpServer())
      .post('/api/v1/samples/batch')
      .set('Authorization', `Bearer ${token}`)
      .send({
        samples: [
          validItem,
          { ...validItem, clientSampleId: 'client-sample-2' },
        ],
      })
      .expect(201);

    expect(response.body).toEqual({ received: 2, created: 2, skipped: 0 });
    expect(prisma.soilSample.createMany).toHaveBeenCalledWith({
      data: [
        storedData(),
        storedData({ clientSampleId: 'client-sample-2' }),
      ],
      skipDuplicates: true,
    });
  });

  it('also ingests a batch as an admin', async () => {
    const token = await authenticate(prisma, Role.ADMIN);
    prisma.soilSample.createMany.mockResolvedValue({ count: 1 });

    await request(app!.getHttpServer())
      .post('/api/v1/samples/batch')
      .set('Authorization', `Bearer ${token}`)
      .send({ samples: [validItem] })
      .expect(201);
  });

  it('reports all items as skipped on a duplicate retry', async () => {
    const token = await authenticate(prisma);
    prisma.soilSample.createMany.mockResolvedValue({ count: 0 });

    const response = await request(app!.getHttpServer())
      .post('/api/v1/samples/batch')
      .set('Authorization', `Bearer ${token}`)
      .send({ samples: [validItem] })
      .expect(201);

    expect(response.body).toEqual({ received: 1, created: 0, skipped: 1 });
  });

  it('rejects the whole batch when an item is invalid', async () => {
    const token = await authenticate(prisma);

    await request(app!.getHttpServer())
      .post('/api/v1/samples/batch')
      .set('Authorization', `Bearer ${token}`)
      .send({ samples: [{ ...validItem, ph: 15 }] })
      .expect(400);

    expect(prisma.soilSample.createMany).not.toHaveBeenCalled();
  });

  it('rejects an empty batch', async () => {
    const token = await authenticate(prisma);

    await request(app!.getHttpServer())
      .post('/api/v1/samples/batch')
      .set('Authorization', `Bearer ${token}`)
      .send({ samples: [] })
      .expect(400);

    expect(prisma.soilSample.createMany).not.toHaveBeenCalled();
  });

  it('rejects the audit queue without an access token', async () => {
    await request(app!.getHttpServer()).get('/api/v1/samples').expect(401);

    expect(prisma.soilSample.findMany).not.toHaveBeenCalled();
  });

  it('forbids a field agent from the audit queue', async () => {
    const token = await authenticate(prisma, Role.FIELD_AGENT);

    await request(app!.getHttpServer())
      .get('/api/v1/samples')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    expect(prisma.soilSample.findMany).not.toHaveBeenCalled();
  });

  it('lists the pending queue for an admin by default', async () => {
    const token = await authenticate(prisma, Role.ADMIN);
    prisma.soilSample.findMany.mockResolvedValue([storedSample()]);

    const response = await request(app!.getHttpServer())
      .get('/api/v1/samples')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject({ id: SAMPLE_ID });
    expect(prisma.soilSample.findMany).toHaveBeenCalledWith({
      where: { status: SampleStatus.PENDING_VALIDATION },
      orderBy: { collectedAt: 'asc' },
      take: 100,
    });
  });

  it('lists the queue filtered by an explicit status', async () => {
    const token = await authenticate(prisma, Role.ADMIN);
    prisma.soilSample.findMany.mockResolvedValue([
      storedSample({ status: SampleStatus.APPROVED }),
    ]);

    await request(app!.getHttpServer())
      .get('/api/v1/samples?status=APPROVED')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(prisma.soilSample.findMany).toHaveBeenCalledWith({
      where: { status: SampleStatus.APPROVED },
      orderBy: { collectedAt: 'asc' },
      take: 100,
    });
  });

  it('rejects an unknown queue status with 400', async () => {
    const token = await authenticate(prisma, Role.ADMIN);

    await request(app!.getHttpServer())
      .get('/api/v1/samples?status=FOO')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);

    expect(prisma.soilSample.findMany).not.toHaveBeenCalled();
  });

  it('rejects an audit without an access token', async () => {
    await request(app!.getHttpServer())
      .patch(`/api/v1/samples/${SAMPLE_ID}/audit`)
      .send({ decision: 'APPROVED' })
      .expect(401);

    expect(prisma.soilSample.updateMany).not.toHaveBeenCalled();
  });

  it('forbids a field agent from auditing a sample', async () => {
    const token = await authenticate(prisma, Role.FIELD_AGENT);

    await request(app!.getHttpServer())
      .patch(`/api/v1/samples/${SAMPLE_ID}/audit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'APPROVED' })
      .expect(403);

    expect(prisma.soilSample.findUnique).not.toHaveBeenCalled();
    expect(prisma.soilSample.updateMany).not.toHaveBeenCalled();
  });

  it('approves a pending sample as an admin', async () => {
    const token = await authenticate(prisma, Role.ADMIN);
    prisma.soilSample.findUnique.mockResolvedValue(storedSample());
    prisma.soilSample.updateMany.mockResolvedValue({ count: 1 });
    prisma.soilSample.findUniqueOrThrow.mockResolvedValue(
      storedSample({ status: SampleStatus.APPROVED }),
    );

    const response = await request(app!.getHttpServer())
      .patch(`/api/v1/samples/${SAMPLE_ID}/audit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'APPROVED' })
      .expect(200);

    expect(response.body).toMatchObject({
      id: SAMPLE_ID,
      status: SampleStatus.APPROVED,
      reviewerNote: null,
    });
    expect(prisma.soilSample.updateMany).toHaveBeenCalledWith({
      where: { id: SAMPLE_ID, status: SampleStatus.PENDING_VALIDATION },
      data: {
        status: SampleStatus.APPROVED,
        reviewedAt: expect.any(Date),
        reviewerNote: null,
      },
    });
  });

  it('rejects a pending sample keeping the reviewer note', async () => {
    const token = await authenticate(prisma, Role.ADMIN);
    prisma.soilSample.findUnique.mockResolvedValue(storedSample());
    prisma.soilSample.updateMany.mockResolvedValue({ count: 1 });
    prisma.soilSample.findUniqueOrThrow.mockResolvedValue(
      storedSample({
        status: SampleStatus.REJECTED,
        reviewerNote: 'pH fora da faixa',
      }),
    );

    const response = await request(app!.getHttpServer())
      .patch(`/api/v1/samples/${SAMPLE_ID}/audit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'REJECTED', note: 'pH fora da faixa' })
      .expect(200);

    expect(response.body).toMatchObject({
      status: SampleStatus.REJECTED,
      reviewerNote: 'pH fora da faixa',
    });
  });

  it('maps a re-audit attempt to 409', async () => {
    const token = await authenticate(prisma, Role.ADMIN);
    prisma.soilSample.findUnique.mockResolvedValue(
      storedSample({ status: SampleStatus.APPROVED }),
    );
    prisma.soilSample.updateMany.mockResolvedValue({ count: 0 });

    await request(app!.getHttpServer())
      .patch(`/api/v1/samples/${SAMPLE_ID}/audit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'REJECTED' })
      .expect(409);
  });

  it('maps a missing sample on audit to 404', async () => {
    const token = await authenticate(prisma, Role.ADMIN);
    prisma.soilSample.findUnique.mockResolvedValue(null);

    await request(app!.getHttpServer())
      .patch(`/api/v1/samples/${MISSING_ID}/audit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'APPROVED' })
      .expect(404);

    expect(prisma.soilSample.updateMany).not.toHaveBeenCalled();
  });

  it('rejects an invalid decision before reaching the service', async () => {
    const token = await authenticate(prisma, Role.ADMIN);

    await request(app!.getHttpServer())
      .patch(`/api/v1/samples/${SAMPLE_ID}/audit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'PENDING_VALIDATION' })
      .expect(400);

    expect(prisma.soilSample.findUnique).not.toHaveBeenCalled();
  });

  it('rejects a malformed id with 400 before touching the database', async () => {
    const token = await authenticate(prisma, Role.ADMIN);

    await request(app!.getHttpServer())
      .patch('/api/v1/samples/not-a-uuid/audit')
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'APPROVED' })
      .expect(400);

    expect(prisma.soilSample.findUnique).not.toHaveBeenCalled();
  });
});
