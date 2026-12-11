import { BadRequestException } from '@nestjs/common';
import { getResolution, gridDisk, latLngToCell } from 'h3-js';
import type { Mock } from 'vitest';
import type { PrismaService } from '../../common/prisma/prisma.service.js';
import { SampleStatus } from '../../generated/prisma/enums.js';
import { ObservatoryService } from './observatory.service.js';

const CELL = latLngToCell(-6.0678, -49.902, 7);

interface GroupRow {
  h3Index: string;
  _count: number;
  _avg: {
    ph: number | null;
    aluminum: number | null;
    calcium: number | null;
    magnesium: number | null;
    potassium: number | null;
    phosphorus: number | null;
  };
}

const groupRow = (overrides: Partial<GroupRow> = {}): GroupRow => ({
  h3Index: CELL,
  _count: 3,
  _avg: {
    ph: 6.456,
    aluminum: 1.234,
    calcium: 10.006,
    magnesium: 2.346,
    potassium: 3.456,
    phosphorus: 4.564,
  },
  ...overrides,
});

type PrismaMock = {
  soilSample: { groupBy: Mock };
};

const prismaMock = (): PrismaMock => ({
  soilSample: { groupBy: vi.fn() },
});

const makeService = (mock: PrismaMock): ObservatoryService =>
  new ObservatoryService(mock as unknown as PrismaService);

const callArgs = (mock: PrismaMock): Record<string, unknown> =>
  mock.soilSample.groupBy.mock.calls[0][0] as Record<string, unknown>;

describe('ObservatoryService', () => {
  it('groups approved samples only and rounds the averages', async () => {
    const prisma = prismaMock();
    prisma.soilSample.groupBy.mockResolvedValue([groupRow()]);

    const result = await makeService(prisma).findCells({});

    expect(prisma.soilSample.groupBy).toHaveBeenCalledWith({
      by: ['h3Index'],
      where: { status: SampleStatus.APPROVED },
      _count: true,
      _avg: {
        ph: true,
        aluminum: true,
        calcium: true,
        magnesium: true,
        potassium: true,
        phosphorus: true,
      },
      orderBy: { h3Index: 'asc' },
    });
    expect(result).toEqual({
      cells: [
        {
          h3Index: CELL,
          sampleCount: 3,
          averages: {
            ph: 6.46,
            aluminum: 1.23,
            calcium: 10.01,
            magnesium: 2.35,
            potassium: 3.46,
            phosphorus: 4.56,
          },
        },
      ],
    });
  });

  it('returns an empty list when no approved cell matches', async () => {
    const prisma = prismaMock();
    prisma.soilSample.groupBy.mockResolvedValue([]);

    await expect(makeService(prisma).findCells({})).resolves.toEqual({
      cells: [],
    });
  });

  it('filters by the H3 ring around the requested cell', async () => {
    const prisma = prismaMock();
    prisma.soilSample.groupBy.mockResolvedValue([]);

    await makeService(prisma).findCells({ h3: CELL, k: 1 });

    expect(callArgs(prisma).where).toEqual({
      status: SampleStatus.APPROVED,
      h3Index: { in: gridDisk(CELL, 1) },
    });
  });

  it('defaults to a ring of 2 when k is omitted', async () => {
    const prisma = prismaMock();
    prisma.soilSample.groupBy.mockResolvedValue([]);

    await makeService(prisma).findCells({ h3: CELL });

    expect(callArgs(prisma).where).toEqual({
      status: SampleStatus.APPROVED,
      h3Index: { in: gridDisk(CELL, 2) },
    });
  });

  it('uses only the center cell when k is 0', async () => {
    const prisma = prismaMock();
    prisma.soilSample.groupBy.mockResolvedValue([]);

    await makeService(prisma).findCells({ h3: CELL, k: 0 });

    expect(callArgs(prisma).where).toEqual({
      status: SampleStatus.APPROVED,
      h3Index: { in: [CELL] },
    });
  });

  it('rejects k without an h3 cell', async () => {
    const prisma = prismaMock();

    await expect(
      makeService(prisma).findCells({ k: 2 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.soilSample.groupBy).not.toHaveBeenCalled();
  });

  it('rejects an invalid H3 cell', async () => {
    const prisma = prismaMock();

    await expect(
      makeService(prisma).findCells({ h3: 'not-a-cell' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.soilSample.groupBy).not.toHaveBeenCalled();
  });

  it('rejects an H3 cell that is not resolution 7', async () => {
    const prisma = prismaMock();
    const otherResolution = latLngToCell(-6.0678, -49.902, 6);

    expect(getResolution(otherResolution)).toBe(6);
    await expect(
      makeService(prisma).findCells({ h3: otherResolution }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.soilSample.groupBy).not.toHaveBeenCalled();
  });

  it('applies an inclusive pH range', async () => {
    const prisma = prismaMock();
    prisma.soilSample.groupBy.mockResolvedValue([]);

    await makeService(prisma).findCells({ phMin: 5.5, phMax: 7 });

    expect(callArgs(prisma).where).toEqual({
      status: SampleStatus.APPROVED,
      ph: { gte: 5.5, lte: 7 },
    });
  });

  it('applies a pH floor alone', async () => {
    const prisma = prismaMock();
    prisma.soilSample.groupBy.mockResolvedValue([]);

    await makeService(prisma).findCells({ phMin: 5.5 });

    expect(callArgs(prisma).where).toEqual({
      status: SampleStatus.APPROVED,
      ph: { gte: 5.5 },
    });
  });

  it('applies date-only bounds inclusively by widening the end date', async () => {
    const prisma = prismaMock();
    prisma.soilSample.groupBy.mockResolvedValue([]);

    await makeService(prisma).findCells({
      from: '2026-12-01',
      to: '2026-12-10',
    });

    expect(callArgs(prisma).where).toEqual({
      status: SampleStatus.APPROVED,
      collectedAt: {
        gte: new Date('2026-12-01T00:00:00.000Z'),
        lt: new Date('2026-12-11T00:00:00.000Z'),
      },
    });
  });

  it('uses a full ISO end timestamp as-is', async () => {
    const prisma = prismaMock();
    prisma.soilSample.groupBy.mockResolvedValue([]);
    const to = '2026-12-10T12:00:00.000Z';

    await makeService(prisma).findCells({ to });

    expect(callArgs(prisma).where).toEqual({
      status: SampleStatus.APPROVED,
      collectedAt: { lte: new Date(to) },
    });
  });

  it('rejects an inverted pH range', async () => {
    const prisma = prismaMock();

    await expect(
      makeService(prisma).findCells({ phMin: 7, phMax: 5 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.soilSample.groupBy).not.toHaveBeenCalled();
  });

  it('rejects an inverted date range', async () => {
    const prisma = prismaMock();

    await expect(
      makeService(prisma).findCells({
        from: '2026-12-10',
        to: '2026-12-01',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.soilSample.groupBy).not.toHaveBeenCalled();
  });

  it('composes ring, pH range and date bounds in a single query', async () => {
    const prisma = prismaMock();
    prisma.soilSample.groupBy.mockResolvedValue([]);

    await makeService(prisma).findCells({
      h3: CELL,
      k: 1,
      phMin: 5.5,
      phMax: 7,
      from: '2026-12-01',
      to: '2026-12-10',
    });

    expect(callArgs(prisma).where).toEqual({
      status: SampleStatus.APPROVED,
      h3Index: { in: gridDisk(CELL, 1) },
      ph: { gte: 5.5, lte: 7 },
      collectedAt: {
        gte: new Date('2026-12-01T00:00:00.000Z'),
        lt: new Date('2026-12-11T00:00:00.000Z'),
      },
    });
  });

  it('never returns coordinates in the mapped cells', async () => {
    const prisma = prismaMock();
    prisma.soilSample.groupBy.mockResolvedValue([groupRow()]);

    const result = await makeService(prisma).findCells({});

    expect(Object.keys(result.cells[0])).toEqual([
      'h3Index',
      'sampleCount',
      'averages',
    ]);
    expect(JSON.stringify(result)).not.toMatch(/latitude|longitude/);
  });
});
