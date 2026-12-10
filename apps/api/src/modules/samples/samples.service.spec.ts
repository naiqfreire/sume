import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Mock } from 'vitest';
import type { PrismaService } from '../../common/prisma/prisma.service.js';
import { SampleStatus } from '../../generated/prisma/enums.js';
import { AuditDecision } from './dto/audit-sample.dto.js';
import { SampleH3Service } from './sample-h3.service.js';
import { SamplesService } from './samples.service.js';

interface SoilSampleRecord {
  id: string;
  clientSampleId: string;
  ph: number;
  aluminum: number;
  calcium: number;
  magnesium: number;
  potassium: number;
  phosphorus: number;
  latitude: number;
  longitude: number;
  h3Index: string;
  status: SampleStatus;
  collectedAt: Date;
  reviewedAt: Date | null;
  reviewerNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const sample = (overrides: Partial<SoilSampleRecord> = {}): SoilSampleRecord => ({
  id: 'sample-1',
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

type PrismaMock = {
  soilSample: {
    createMany: Mock;
    findMany: Mock;
    findUnique: Mock;
    findUniqueOrThrow: Mock;
    updateMany: Mock;
  };
};

const prismaMock = (): PrismaMock => ({
  soilSample: {
    createMany: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    updateMany: vi.fn(),
  },
});

const asPrisma = (mock: PrismaMock): PrismaService =>
  mock as unknown as PrismaService;

const makeService = (mock: PrismaMock): SamplesService =>
  new SamplesService(asPrisma(mock), new SampleH3Service());

const batchItem = (overrides: Record<string, unknown> = {}) => ({
  clientSampleId: 'client-sample-1',
  ph: 5.5,
  aluminum: 0.4,
  calcium: 2.1,
  magnesium: 0.9,
  potassium: 0.3,
  phosphorus: 12,
  latitude: -6.0678,
  longitude: -49.902,
  collectedAt: new Date('2026-12-01T10:00:00.000Z'),
  ...overrides,
});

const storedData = (overrides: Record<string, unknown> = {}) => ({
  ...batchItem(),
  h3Index: '87814ad30ffffff',
  status: SampleStatus.PENDING_VALIDATION,
  ...overrides,
});

describe('SamplesService', () => {
  describe('ingestBatch', () => {
    it('inserts items with the computed H3 index and pending status', async () => {
      const prisma = prismaMock();
      prisma.soilSample.createMany.mockResolvedValue({ count: 2 });

      const result = await makeService(prisma).ingestBatch({
        samples: [
          batchItem(),
          batchItem({ clientSampleId: 'client-sample-2' }),
        ],
      });

      expect(prisma.soilSample.createMany).toHaveBeenCalledWith({
        data: [
          storedData(),
          storedData({ clientSampleId: 'client-sample-2' }),
        ],
        skipDuplicates: true,
      });
      expect(result).toEqual({ received: 2, created: 2, skipped: 0 });
    });

    it('reports every item as skipped on a duplicate retry', async () => {
      const prisma = prismaMock();
      prisma.soilSample.createMany.mockResolvedValue({ count: 0 });

      const result = await makeService(prisma).ingestBatch({
        samples: [batchItem()],
      });

      expect(result).toEqual({ received: 1, created: 0, skipped: 1 });
    });

    it('reports a partial duplicate batch', async () => {
      const prisma = prismaMock();
      prisma.soilSample.createMany.mockResolvedValue({ count: 1 });

      const result = await makeService(prisma).ingestBatch({
        samples: [
          batchItem(),
          batchItem({ clientSampleId: 'client-sample-2' }),
        ],
      });

      expect(result).toEqual({ received: 2, created: 1, skipped: 1 });
    });

    it('propagates unexpected createMany errors', async () => {
      const prisma = prismaMock();
      const failure = new Error('connection lost');
      prisma.soilSample.createMany.mockRejectedValue(failure);

      await expect(
        makeService(prisma).ingestBatch({ samples: [batchItem()] }),
      ).rejects.toBe(failure);
    });
  });

  describe('listQueue', () => {
    it('lists pending samples capped at 100, oldest collected first', async () => {
      const prisma = prismaMock();
      prisma.soilSample.findMany.mockResolvedValue([sample()]);

      const result = await makeService(prisma).listQueue(
        SampleStatus.PENDING_VALIDATION,
      );

      expect(prisma.soilSample.findMany).toHaveBeenCalledWith({
        where: { status: SampleStatus.PENDING_VALIDATION },
        orderBy: { collectedAt: 'asc' },
        take: 100,
      });
      expect(result).toEqual([sample()]);
    });

    it('lists samples by an explicit status', async () => {
      const prisma = prismaMock();
      prisma.soilSample.findMany.mockResolvedValue([
        sample({ status: SampleStatus.APPROVED }),
      ]);

      const result = await makeService(prisma).listQueue(SampleStatus.APPROVED);

      expect(prisma.soilSample.findMany).toHaveBeenCalledWith({
        where: { status: SampleStatus.APPROVED },
        orderBy: { collectedAt: 'asc' },
        take: 100,
      });
      expect(result).toEqual([sample({ status: SampleStatus.APPROVED })]);
    });
  });

  describe('audit', () => {
    it('approves a pending sample and stamps the review', async () => {
      const prisma = prismaMock();
      const reviewed = sample({
        status: SampleStatus.APPROVED,
        reviewedAt: new Date('2026-12-02T09:00:00.000Z'),
        reviewerNote: null,
      });
      prisma.soilSample.findUnique.mockResolvedValueOnce(sample());
      prisma.soilSample.findUniqueOrThrow.mockResolvedValue(reviewed);
      prisma.soilSample.updateMany.mockResolvedValue({ count: 1 });

      const result = await makeService(prisma).audit('sample-1', {
        decision: AuditDecision.APPROVED,
      });

      expect(prisma.soilSample.updateMany).toHaveBeenCalledWith({
        where: { id: 'sample-1', status: SampleStatus.PENDING_VALIDATION },
        data: {
          status: SampleStatus.APPROVED,
          reviewedAt: expect.any(Date),
          reviewerNote: null,
        },
      });
      expect(result).toEqual(reviewed);
    });

    it('rejects a pending sample keeping the reviewer note', async () => {
      const prisma = prismaMock();
      const reviewed = sample({
        status: SampleStatus.REJECTED,
        reviewerNote: 'pH fora da faixa',
      });
      prisma.soilSample.findUnique.mockResolvedValueOnce(sample());
      prisma.soilSample.findUniqueOrThrow.mockResolvedValue(reviewed);
      prisma.soilSample.updateMany.mockResolvedValue({ count: 1 });

      const result = await makeService(prisma).audit('sample-1', {
        decision: AuditDecision.REJECTED,
        note: 'pH fora da faixa',
      });

      expect(prisma.soilSample.updateMany).toHaveBeenCalledWith({
        where: { id: 'sample-1', status: SampleStatus.PENDING_VALIDATION },
        data: {
          status: SampleStatus.REJECTED,
          reviewedAt: expect.any(Date),
          reviewerNote: 'pH fora da faixa',
        },
      });
      expect(result).toEqual(reviewed);
    });

    it('maps an already reviewed sample to 409', async () => {
      const prisma = prismaMock();
      prisma.soilSample.findUnique.mockResolvedValue(
        sample({ status: SampleStatus.APPROVED }),
      );
      prisma.soilSample.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        makeService(prisma).audit('sample-1', {
          decision: AuditDecision.REJECTED,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('maps a missing sample to 404 without touching updateMany', async () => {
      const prisma = prismaMock();
      prisma.soilSample.findUnique.mockResolvedValue(null);

      await expect(
        makeService(prisma).audit('missing', {
          decision: AuditDecision.APPROVED,
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.soilSample.updateMany).not.toHaveBeenCalled();
    });

    it('propagates unexpected updateMany errors', async () => {
      const prisma = prismaMock();
      const failure = new Error('connection lost');
      prisma.soilSample.findUnique.mockResolvedValue(sample());
      prisma.soilSample.updateMany.mockRejectedValue(failure);

      await expect(
        makeService(prisma).audit('sample-1', {
          decision: AuditDecision.APPROVED,
        }),
      ).rejects.toBe(failure);
    });
  });
});
