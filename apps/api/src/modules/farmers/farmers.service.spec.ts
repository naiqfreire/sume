import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Mock } from 'vitest';
import type { PrismaService } from '../../common/prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { FarmersService } from './farmers.service.js';

interface FarmerRecord {
  id: string;
  fullName: string;
  taxId: string;
  contact: string;
  propertyName: string;
  createdAt: Date;
  updatedAt: Date;
}

const farmer = (overrides: Partial<FarmerRecord> = {}): FarmerRecord => ({
  id: 'farmer-1',
  fullName: 'Maria Silva',
  taxId: '12345678901',
  contact: '(94) 99999-0000',
  propertyName: 'Sítio Boa Vista',
  createdAt: new Date('2026-12-01T12:00:00.000Z'),
  updatedAt: new Date('2026-12-01T12:00:00.000Z'),
  ...overrides,
});

type PrismaMock = {
  farmer: {
    create: Mock;
    findMany: Mock;
    findUnique: Mock;
    update: Mock;
  };
};

const prismaMock = (): PrismaMock => ({
  farmer: {
    create: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
});

const asPrisma = (mock: PrismaMock): PrismaService =>
  mock as unknown as PrismaService;

const makeService = (mock: PrismaMock): FarmersService =>
  new FarmersService(asPrisma(mock));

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

const dto = {
  fullName: 'Maria Silva',
  taxId: '12345678901',
  contact: '(94) 99999-0000',
  propertyName: 'Sítio Boa Vista',
};

describe('FarmersService', () => {
  it('creates a farmer with the validated payload', async () => {
    const prisma = prismaMock();
    prisma.farmer.create.mockResolvedValue(farmer());

    const result = await makeService(prisma).create(dto);

    expect(prisma.farmer.create).toHaveBeenCalledWith({ data: dto });
    expect(result).toEqual(farmer());
  });

  it('maps a duplicate tax ID on create to 409', async () => {
    const prisma = prismaMock();
    prisma.farmer.create.mockRejectedValue(uniqueViolation());

    await expect(makeService(prisma).create(dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('propagates unexpected create errors', async () => {
    const prisma = prismaMock();
    const failure = new Error('connection lost');
    prisma.farmer.create.mockRejectedValue(failure);

    await expect(makeService(prisma).create(dto)).rejects.toBe(failure);
  });

  it('lists farmers newest first', async () => {
    const prisma = prismaMock();
    prisma.farmer.findMany.mockResolvedValue([farmer()]);

    const result = await makeService(prisma).findAll();

    expect(prisma.farmer.findMany).toHaveBeenCalledWith({
      orderBy: { createdAt: 'desc' },
    });
    expect(result).toEqual([farmer()]);
  });

  it('returns a farmer by id', async () => {
    const prisma = prismaMock();
    prisma.farmer.findUnique.mockResolvedValue(farmer());

    const result = await makeService(prisma).findOne('farmer-1');

    expect(prisma.farmer.findUnique).toHaveBeenCalledWith({
      where: { id: 'farmer-1' },
    });
    expect(result).toEqual(farmer());
  });

  it('throws 404 when the farmer does not exist', async () => {
    const prisma = prismaMock();
    prisma.farmer.findUnique.mockResolvedValue(null);

    await expect(makeService(prisma).findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('updates a farmer', async () => {
    const prisma = prismaMock();
    const change = { contact: '(94) 98888-1111' };
    prisma.farmer.update.mockResolvedValue(farmer(change));

    const result = await makeService(prisma).update('farmer-1', change);

    expect(prisma.farmer.update).toHaveBeenCalledWith({
      where: { id: 'farmer-1' },
      data: change,
    });
    expect(result).toEqual(farmer(change));
  });

  it('maps a missing record on update to 404', async () => {
    const prisma = prismaMock();
    prisma.farmer.update.mockRejectedValue(recordNotFound());

    await expect(
      makeService(prisma).update('missing', { contact: '(94) 98888-1111' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('maps a duplicate tax ID on update to 409', async () => {
    const prisma = prismaMock();
    prisma.farmer.update.mockRejectedValue(uniqueViolation());

    await expect(
      makeService(prisma).update('farmer-1', { taxId: '98765432100' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
