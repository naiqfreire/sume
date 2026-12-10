import { verify } from 'argon2';
import type { Mock } from 'vitest';
import { seedUsers, type SeedUserStore } from './seed-users.js';

type StoreMock = { user: { upsert: Mock } };

const store = (): StoreMock => ({ user: { upsert: vi.fn() } });

const asStore = (mock: StoreMock): SeedUserStore =>
  mock as unknown as SeedUserStore;

describe('seedUsers', () => {
  it('upserts normalized demo users with argon2id hashes', async () => {
    const prisma = store();

    await seedUsers(asStore(prisma), [
      {
        email: ' Admin@Sume.local ',
        password: 'admin-password',
        role: 'ADMIN',
      },
      {
        email: 'Field@Sume.local',
        password: 'field-password',
        role: 'FIELD_AGENT',
      },
    ]);

    expect(prisma.user.upsert).toHaveBeenCalledTimes(2);

    const [adminArgs] = prisma.user.upsert.mock.calls[0] as [
      {
        where: { email: string };
        update: { passwordHash: string; role: string };
        create: { email: string; passwordHash: string; role: string };
      },
    ];
    expect(adminArgs.where).toEqual({ email: 'admin@sume.local' });
    expect(adminArgs.create.email).toBe('admin@sume.local');
    expect(adminArgs.create.role).toBe('ADMIN');
    expect(await verify(adminArgs.create.passwordHash, 'admin-password')).toBe(
      true,
    );

    const [fieldArgs] = prisma.user.upsert.mock.calls[1] as [
      {
        create: { email: string; role: string; passwordHash: string };
      },
    ];
    expect(fieldArgs.create).toMatchObject({
      email: 'field@sume.local',
      role: 'FIELD_AGENT',
    });
    expect(await verify(fieldArgs.create.passwordHash, 'field-password')).toBe(
      true,
    );
  });

  it('is idempotent because it upserts by email', async () => {
    const prisma = store();
    const users = [
      { email: 'admin@sume.local', password: 'admin-password', role: 'ADMIN' as const },
    ];

    await seedUsers(asStore(prisma), users);
    await seedUsers(asStore(prisma), users);

    expect(prisma.user.upsert).toHaveBeenCalledTimes(2);
    expect(prisma.user.upsert.mock.calls[0][0].where).toEqual({
      email: 'admin@sume.local',
    });
    expect(prisma.user.upsert.mock.calls[1][0].where).toEqual({
      email: 'admin@sume.local',
    });
  });

  it('does nothing when there are no demo users', async () => {
    const prisma = store();

    await seedUsers(asStore(prisma), []);

    expect(prisma.user.upsert).not.toHaveBeenCalled();
  });
});
