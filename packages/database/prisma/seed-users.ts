import { argon2id, hash } from 'argon2';

export type DemoRole = 'ADMIN' | 'FIELD_AGENT';

export interface DemoUser {
  email: string;
  password: string;
  role: DemoRole;
}

export interface SeedUserStore {
  user: {
    upsert(args: {
      where: { email: string };
      update: { passwordHash: string; role: DemoRole };
      create: { email: string; passwordHash: string; role: DemoRole };
    }): Promise<unknown>;
  };
}

export async function seedUsers(
  prisma: SeedUserStore,
  users: DemoUser[],
): Promise<void> {
  for (const user of users) {
    const email = user.email.trim().toLowerCase();
    const passwordHash = await hash(user.password, { type: argon2id });

    await prisma.user.upsert({
      where: { email },
      update: { passwordHash, role: user.role },
      create: { email, passwordHash, role: user.role },
    });
  }
}
