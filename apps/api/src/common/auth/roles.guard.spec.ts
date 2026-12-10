import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { Role } from '../../generated/prisma/enums.js';
import { RolesGuard } from './roles.guard.js';
import { ROLES_KEY, Roles } from './roles.decorator.js';

const contextWith = (user: { role: Role } | undefined): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
    getHandler: () => ({}),
    getClass: () => ({}),
  }) as unknown as ExecutionContext;

const guardWith = (roles: Role[] | undefined): RolesGuard =>
  new RolesGuard({
    getAllAndOverride: vi.fn().mockReturnValue(roles),
  } as unknown as Reflector);

describe('RolesGuard', () => {
  it('allows a route with no role metadata', () => {
    expect(
      guardWith(undefined).canActivate(
        contextWith({ role: Role.FIELD_AGENT }),
      ),
    ).toBe(true);
  });

  it('allows a user whose role is in the metadata', () => {
    expect(
      guardWith([Role.ADMIN]).canActivate(contextWith({ role: Role.ADMIN })),
    ).toBe(true);
  });

  it('rejects a user whose role is not in the metadata', () => {
    expect(() =>
      guardWith([Role.ADMIN]).canActivate(
        contextWith({ role: Role.FIELD_AGENT }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects an unauthenticated request when roles are required', () => {
    expect(() => guardWith([Role.ADMIN]).canActivate(contextWith(undefined))).toThrow(
      ForbiddenException,
    );
  });
});

describe('@Roles', () => {
  it('stores the required roles as route metadata', () => {
    class Handler {
      @Roles(Role.ADMIN, Role.FIELD_AGENT)
      run(): void {}
    }

    const handler = Object.getOwnPropertyDescriptor(
      Handler.prototype,
      'run',
    )?.value;

    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([
      Role.ADMIN,
      Role.FIELD_AGENT,
    ]);
  });
});
