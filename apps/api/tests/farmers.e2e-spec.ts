import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { Mock } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/common/prisma/prisma.service.js';
import { Prisma } from '../src/generated/prisma/client.js';
import { Role } from '../src/generated/prisma/enums.js';

process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.JWT_ACCESS_TTL = '15m';
process.env.JWT_REFRESH_TTL = '7d';

const ACCESS_SECRET = 'test-access-secret';
const FARMER_ID = '9f1c2f7e-3b4a-4c5d-8e9f-0123456789ab';
const MISSING_ID = 'b3b6b1e2-5f2a-4c1d-9e8f-a1b2c3d4e5f6';

type PrismaMock = {
  $queryRaw: Mock;
  user: { findUnique: Mock };
  farmer: {
    create: Mock;
    findMany: Mock;
    findUnique: Mock;
    update: Mock;
  };
};

const prismaMock = (): PrismaMock => ({
  $queryRaw: vi.fn().mockResolvedValue([{ version: '3.5 USE_GEOS=1' }]),
  user: { findUnique: vi.fn() },
  farmer: {
    create: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
});

const storedFarmer = (overrides: Record<string, unknown> = {}) => ({
  id: FARMER_ID,
  fullName: 'Maria Silva',
  taxId: '12345678901',
  contact: '(94) 99999-0000',
  propertyName: 'Sítio Boa Vista',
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

const uniqueViolation = (): Prisma.PrismaClientKnownRequestError =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '7.10.1',
    meta: { target: ['tax_id'] },
  });

const recordNotFound = (): Prisma.PrismaClientKnownRequestError =>
  new Prisma.PrismaClientKnownRequestError('Record not found', {
    code: 'P2025',
    clientVersion: '7.10.1',
  });

const validPayload = {
  fullName: 'Maria Silva',
  taxId: '123.456.789-01',
  contact: '(94) 99999-0000',
  propertyName: 'Sítio Boa Vista',
};

describe('Farmers endpoints', () => {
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

  it('rejects requests without an access token', async () => {
    await request(app!.getHttpServer())
      .post('/api/v1/farmers')
      .send(validPayload)
      .expect(401);

    expect(prisma.farmer.create).not.toHaveBeenCalled();
  });

  it('creates a farmer as a field agent and normalizes the tax ID', async () => {
    const token = await authenticate(prisma, Role.FIELD_AGENT);
    prisma.farmer.create.mockResolvedValue(storedFarmer());

    const response = await request(app!.getHttpServer())
      .post('/api/v1/farmers')
      .set('Authorization', `Bearer ${token}`)
      .send(validPayload)
      .expect(201);

    expect(response.body).toMatchObject({
      id: FARMER_ID,
      fullName: 'Maria Silva',
      taxId: '12345678901',
      contact: '(94) 99999-0000',
      propertyName: 'Sítio Boa Vista',
    });
    expect(prisma.farmer.create).toHaveBeenCalledWith({
      data: {
        fullName: 'Maria Silva',
        taxId: '12345678901',
        contact: '(94) 99999-0000',
        propertyName: 'Sítio Boa Vista',
      },
    });
  });

  it('lists farmers for an admin, newest first', async () => {
    const token = await authenticate(prisma, Role.ADMIN);
    prisma.farmer.findMany.mockResolvedValue([storedFarmer()]);

    const response = await request(app!.getHttpServer())
      .get('/api/v1/farmers')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject({ id: FARMER_ID });
    expect(prisma.farmer.findMany).toHaveBeenCalledWith({
      orderBy: { createdAt: 'desc' },
    });
  });

  it('returns a farmer by id', async () => {
    const token = await authenticate(prisma);
    prisma.farmer.findUnique.mockResolvedValue(storedFarmer());

    const response = await request(app!.getHttpServer())
      .get(`/api/v1/farmers/${FARMER_ID}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toMatchObject({ id: FARMER_ID });
    expect(prisma.farmer.findUnique).toHaveBeenCalledWith({
      where: { id: FARMER_ID },
    });
  });

  it('returns 404 for a farmer that does not exist', async () => {
    const token = await authenticate(prisma);
    prisma.farmer.findUnique.mockResolvedValue(null);

    await request(app!.getHttpServer())
      .get(`/api/v1/farmers/${MISSING_ID}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });

  it('rejects a malformed id with 400 before touching the database', async () => {
    const token = await authenticate(prisma);

    await request(app!.getHttpServer())
      .get('/api/v1/farmers/not-a-uuid')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);

    expect(prisma.farmer.findUnique).not.toHaveBeenCalled();
  });

  it('updates a farmer and maps a missing record to 404', async () => {
    const token = await authenticate(prisma);
    prisma.farmer.update.mockResolvedValue(
      storedFarmer({ contact: '(94) 98888-1111' }),
    );

    await request(app!.getHttpServer())
      .patch(`/api/v1/farmers/${FARMER_ID}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ contact: '(94) 98888-1111' })
      .expect(200)
      .expect((response) => {
        expect(response.body.contact).toBe('(94) 98888-1111');
      });

    prisma.farmer.update.mockRejectedValue(recordNotFound());

    await request(app!.getHttpServer())
      .patch(`/api/v1/farmers/${MISSING_ID}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ contact: '(94) 98888-1111' })
      .expect(404);
  });

  it('rejects an explicit null field on update with 400', async () => {
    const token = await authenticate(prisma);

    await request(app!.getHttpServer())
      .patch(`/api/v1/farmers/${FARMER_ID}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName: null })
      .expect(400);

    expect(prisma.farmer.update).not.toHaveBeenCalled();
  });

  it('maps a duplicate tax ID on update to 409', async () => {
    const token = await authenticate(prisma);
    prisma.farmer.update.mockRejectedValue(uniqueViolation());

    await request(app!.getHttpServer())
      .patch(`/api/v1/farmers/${FARMER_ID}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ taxId: '98.765.432/0001-10' })
      .expect(409);
  });

  it('rejects an invalid payload before reaching the service', async () => {
    const token = await authenticate(prisma);

    await request(app!.getHttpServer())
      .post('/api/v1/farmers')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Al',
        taxId: '123',
        contact: '123',
        propertyName: 'X',
      })
      .expect(400);

    expect(prisma.farmer.create).not.toHaveBeenCalled();
  });

  it('maps a duplicate tax ID to 409', async () => {
    const token = await authenticate(prisma);
    prisma.farmer.create.mockRejectedValue(uniqueViolation());

    await request(app!.getHttpServer())
      .post('/api/v1/farmers')
      .set('Authorization', `Bearer ${token}`)
      .send(validPayload)
      .expect(409);
  });
});
