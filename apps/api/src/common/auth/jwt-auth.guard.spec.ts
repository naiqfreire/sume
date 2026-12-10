import { UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Mock } from 'vitest';
import { Role } from '../../generated/prisma/enums.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import type { AuthenticatedUser } from './auth.types.js';

const SECRET = 'test-access-secret';

const contextWith = (
  request: Record<string, unknown>,
): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

const prismaWith = (findUnique: Mock): PrismaService =>
  ({ user: { findUnique } }) as unknown as PrismaService;

const makeGuard = (findUnique: Mock): JwtAuthGuard =>
  new JwtAuthGuard(new JwtService({ secret: SECRET }), prismaWith(findUnique));

describe('JwtAuthGuard', () => {
  it('attaches the authenticated user for a valid bearer token', async () => {
    const token = await new JwtService().signAsync(
      { sub: 'user-1', role: Role.ADMIN },
      { secret: SECRET },
    );
    const request: {
      headers: { authorization: string };
      user?: AuthenticatedUser;
    } = {
      headers: { authorization: `Bearer ${token}` },
    };
    const findUnique = vi.fn().mockResolvedValue({
      id: 'user-1',
      email: 'admin@sume.local',
      role: Role.ADMIN,
    });

    await expect(
      makeGuard(findUnique).canActivate(contextWith(request)),
    ).resolves.toBe(true);
    expect(findUnique).toHaveBeenCalledWith({ where: { id: 'user-1' } });
    expect(request.user).toEqual({
      id: 'user-1',
      email: 'admin@sume.local',
      role: Role.ADMIN,
    });
  });

  it('rejects a request without an authorization header', async () => {
    await expect(
      makeGuard(vi.fn()).canActivate(contextWith({ headers: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a non-bearer authorization scheme', async () => {
    await expect(
      makeGuard(vi.fn()).canActivate(
        contextWith({ headers: { authorization: 'Basic abc' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an invalid token', async () => {
    await expect(
      makeGuard(vi.fn()).canActivate(
        contextWith({ headers: { authorization: 'Bearer not-a-jwt' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token whose user no longer exists', async () => {
    const token = await new JwtService().signAsync(
      { sub: 'missing-user', role: Role.ADMIN },
      { secret: SECRET },
    );
    const findUnique = vi.fn().mockResolvedValue(null);

    await expect(
      makeGuard(findUnique).canActivate(
        contextWith({ headers: { authorization: `Bearer ${token}` } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
