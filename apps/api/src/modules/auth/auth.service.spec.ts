import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { argon2id, hash } from 'argon2';
import { createHash } from 'node:crypto';
import type { Mock } from 'vitest';
import type { PrismaService } from '../../common/prisma/prisma.service.js';
import { Role } from '../../generated/prisma/enums.js';
import { AuthService } from './auth.service.js';

const ACCESS_SECRET = 'test-access-secret';
const REFRESH_SECRET = 'test-refresh-secret';

const sha256 = (value: string): string =>
  createHash('sha256').update(value).digest('hex');

const configWith = (values: Record<string, string> = {}): ConfigService =>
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

type PrismaMock = {
  user: { findUnique: Mock };
  refreshToken: { create: Mock; findUnique: Mock; deleteMany: Mock };
};

const prismaMock = (): PrismaMock => ({
  user: { findUnique: vi.fn() },
  refreshToken: { create: vi.fn(), findUnique: vi.fn(), deleteMany: vi.fn() },
});

const asPrisma = (mock: PrismaMock): PrismaService =>
  mock as unknown as PrismaService;

const makeService = (prisma: PrismaMock): AuthService =>
  new AuthService(
    asPrisma(prisma),
    new JwtService({ secret: ACCESS_SECRET }),
    configWith({
      JWT_REFRESH_SECRET: REFRESH_SECRET,
      JWT_REFRESH_TTL: '7d',
    }),
  );

const storedUser = (overrides: Record<string, unknown> = {}) => ({
  id: 'user-1',
  email: 'admin@sume.local',
  passwordHash: '',
  role: Role.ADMIN,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('AuthService.login', () => {
  it('returns an access token and stores a hashed refresh token', async () => {
    const passwordHash = await hash('secret-password', { type: argon2id });
    const prisma = prismaMock();
    prisma.user.findUnique.mockResolvedValue(storedUser({ passwordHash }));
    prisma.refreshToken.create.mockResolvedValue({});

    const result = await makeService(prisma).login({
      email: ' Admin@Sume.local ',
      password: 'secret-password',
      role: Role.ADMIN,
    });

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'admin@sume.local' },
    });
    expect(result.user).toEqual({
      id: 'user-1',
      email: 'admin@sume.local',
      role: Role.ADMIN,
    });
    expect(result.accessToken).toEqual(expect.any(String));
    expect(result.refreshToken).toEqual(expect.any(String));

    const decoded = await new JwtService().verifyAsync<{
      sub: string;
      role: Role;
    }>(result.accessToken, { secret: ACCESS_SECRET });
    expect(decoded).toMatchObject({ sub: 'user-1', role: Role.ADMIN });

    const data = prisma.refreshToken.create.mock.calls[0][0].data;
    expect(data.userId).toBe('user-1');
    expect(data.tokenHash).toBe(sha256(result.refreshToken));
    expect(data.expiresAt.getTime()).toBeGreaterThan(
      Date.now() + 6 * 24 * 60 * 60 * 1000,
    );
  });

  it('rejects a wrong password', async () => {
    const prisma = prismaMock();
    prisma.user.findUnique.mockResolvedValue(
      storedUser({ passwordHash: await hash('correct', { type: argon2id }) }),
    );

    await expect(
      makeService(prisma).login({
        email: 'admin@sume.local',
        password: 'wrong',
        role: Role.ADMIN,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });

  it('rejects an unknown email', async () => {
    const prisma = prismaMock();
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      makeService(prisma).login({
        email: 'nobody@sume.local',
        password: 'secret-password',
        role: Role.ADMIN,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a role that does not match the stored user', async () => {
    const prisma = prismaMock();
    prisma.user.findUnique.mockResolvedValue(
      storedUser({
        passwordHash: await hash('secret-password', { type: argon2id }),
      }),
    );

    await expect(
      makeService(prisma).login({
        email: 'admin@sume.local',
        password: 'secret-password',
        role: Role.FIELD_AGENT,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });
});

describe('AuthService.refresh', () => {
  const refreshToken = (): Promise<string> =>
    new JwtService().signAsync(
      { sub: 'user-1', jti: 'jti-1' },
      { secret: REFRESH_SECRET, expiresIn: '7d' },
    );

  it('returns a new access token for a stored, unexpired refresh token', async () => {
    const token = await refreshToken();
    const prisma = prismaMock();
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-1',
      userId: 'user-1',
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 60_000),
      createdAt: new Date(),
      user: storedUser(),
    });

    const result = await makeService(prisma).refresh(token);

    expect(prisma.refreshToken.findUnique).toHaveBeenCalledWith({
      where: { tokenHash: sha256(token) },
      include: { user: true },
    });
    const decoded = await new JwtService().verifyAsync<{ sub: string }>(
      result.accessToken,
      { secret: ACCESS_SECRET },
    );
    expect(decoded.sub).toBe('user-1');
  });

  it('rejects a token that is not a valid JWT', async () => {
    const prisma = prismaMock();

    await expect(makeService(prisma).refresh('not-a-jwt')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a token with no stored record', async () => {
    const token = await refreshToken();
    const prisma = prismaMock();
    prisma.refreshToken.findUnique.mockResolvedValue(null);

    await expect(makeService(prisma).refresh(token)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects and deletes an expired token', async () => {
    const token = await refreshToken();
    const prisma = prismaMock();
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-1',
      userId: 'user-1',
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() - 1_000),
      createdAt: new Date(),
      user: storedUser(),
    });

    await expect(makeService(prisma).refresh(token)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({
      where: { id: 'rt-1' },
    });
  });
});

describe('AuthService.logout', () => {
  it('deletes the stored refresh token row', async () => {
    const prisma = prismaMock();

    await makeService(prisma).logout('refresh-token-value');

    expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({
      where: { tokenHash: sha256('refresh-token-value') },
    });
  });
});
