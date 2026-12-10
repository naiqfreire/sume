import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { argon2id, hash } from 'argon2';
import { createHash } from 'node:crypto';
import request from 'supertest';
import type { Mock } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/common/prisma/prisma.service.js';
import { Role } from '../src/generated/prisma/enums.js';

process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.JWT_ACCESS_TTL = '15m';
process.env.JWT_REFRESH_TTL = '7d';

const sha256 = (value: string): string =>
  createHash('sha256').update(value).digest('hex');

type PrismaMock = {
  $queryRaw: Mock;
  user: { findUnique: Mock };
  refreshToken: { create: Mock; findUnique: Mock; deleteMany: Mock };
};

const prismaMock = (): PrismaMock => ({
  $queryRaw: vi.fn().mockResolvedValue([{ version: '3.5 USE_GEOS=1' }]),
  user: { findUnique: vi.fn() },
  refreshToken: { create: vi.fn(), findUnique: vi.fn(), deleteMany: vi.fn() },
});

const storedUser = (overrides: Record<string, unknown> = {}) => ({
  id: 'user-1',
  email: 'admin@sume.local',
  passwordHash: '',
  role: Role.ADMIN,
  createdAt: new Date(),
  updatedAt: new Date(),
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

const cookieHeader = (setCookie: string | string[] | undefined): string => {
  const value = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  if (!value) {
    throw new Error('Expected a Set-Cookie header');
  }
  return value.split(';')[0];
};

describe('Auth endpoints', () => {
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

  it('logs in, sets an HttpOnly refresh cookie, and returns the current user', async () => {
    const passwordHash = await hash('secret-password', { type: argon2id });
    prisma.user.findUnique.mockResolvedValue(storedUser({ passwordHash }));
    prisma.refreshToken.create.mockResolvedValue({});

    const login = await request(app!.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: ' Admin@Sume.local ',
        password: 'secret-password',
        role: Role.ADMIN,
      })
      .expect(200);

    expect(login.body.user).toEqual({
      id: 'user-1',
      email: 'admin@sume.local',
      role: Role.ADMIN,
    });
    expect(login.body.accessToken).toEqual(expect.any(String));

    const cookie = cookieHeader(login.headers['set-cookie']);
    expect(cookie).toMatch(/^sume_refresh=/);
    expect(login.headers['set-cookie']?.toString()).toContain('HttpOnly');
    expect(login.headers['set-cookie']?.toString()).toContain(
      'Path=/api/v1/auth',
    );

    await request(app!.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200)
      .expect({
        id: 'user-1',
        email: 'admin@sume.local',
        role: Role.ADMIN,
      });
  });

  it('rejects a wrong role', async () => {
    prisma.user.findUnique.mockResolvedValue(
      storedUser({
        passwordHash: await hash('secret-password', { type: argon2id }),
      }),
    );

    await request(app!.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@sume.local',
        password: 'secret-password',
        role: Role.FIELD_AGENT,
      })
      .expect(401);

    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });

  it('rejects an invalid role with a validation error', async () => {
    await request(app!.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@sume.local',
        password: 'secret-password',
        role: 'AGRONOMIST',
      })
      .expect(400);
  });

  it('refreshes with the cookie and revokes the session on logout', async () => {
    prisma.user.findUnique.mockResolvedValue(
      storedUser({
        passwordHash: await hash('secret-password', { type: argon2id }),
      }),
    );
    prisma.refreshToken.create.mockResolvedValue({});

    const agent = request.agent(app!.getHttpServer());
    const login = await agent
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@sume.local',
        password: 'secret-password',
        role: Role.ADMIN,
      })
      .expect(200);

    const rawCookie = cookieHeader(login.headers['set-cookie']);
    const refreshToken = decodeURIComponent(rawCookie.split('=')[1]);
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-1',
      userId: 'user-1',
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + 60_000),
      createdAt: new Date(),
      user: storedUser(),
    });

    await agent.post('/api/v1/auth/refresh').expect(200);

    await agent.post('/api/v1/auth/logout').expect(204);
    expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({
      where: { tokenHash: sha256(refreshToken) },
    });

    prisma.refreshToken.findUnique.mockResolvedValue(null);
    await request(app!.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', rawCookie)
      .expect(401);
  });

  it('rejects /auth/me without a token', async () => {
    await request(app!.getHttpServer()).get('/api/v1/auth/me').expect(401);
  });

  it('keeps /health public after the global prefix', async () => {
    await request(app!.getHttpServer()).get('/health').expect(200);
  });
});
