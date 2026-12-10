import { PrismaPg } from '@prisma/adapter-pg';
import { config } from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '../../../apps/api/src/generated/prisma/client.js';
import { seedUsers, type DemoUser } from './seed-users.js';

config({
  path: resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env'),
});

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name}`);
  }
  return value;
};

const demoUsers = (): DemoUser[] => [
  {
    email: required('DEMO_ADMIN_EMAIL'),
    password: required('DEMO_ADMIN_PASSWORD'),
    role: 'ADMIN',
  },
  {
    email: required('DEMO_FIELD_EMAIL'),
    password: required('DEMO_FIELD_PASSWORD'),
    role: 'FIELD_AGENT',
  },
];

const main = async (): Promise<void> => {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: required('DATABASE_URL'),
    }),
  });

  try {
    const users = demoUsers();
    await seedUsers(prisma, users);
    console.log(
      `Seeded demo users: ${users
        .map((user) => user.email.trim().toLowerCase())
        .join(', ')}`,
    );
  } finally {
    await prisma.$disconnect();
  }
};

await main();
