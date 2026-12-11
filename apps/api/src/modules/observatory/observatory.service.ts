import { BadRequestException, Injectable } from '@nestjs/common';
import { getResolution, gridDisk, isValidCell } from 'h3-js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { SampleStatus } from '../../generated/prisma/enums.js';
import type { ObservatoryQueryDto } from './dto/observatory-query.dto.js';

export const OBSERVATORY_H3_RESOLUTION = 7;
export const DEFAULT_RING_SIZE = 2;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface ObservatoryAverages {
  ph: number;
  aluminum: number;
  calcium: number;
  magnesium: number;
  potassium: number;
  phosphorus: number;
}

export interface ObservatoryCell {
  h3Index: string;
  sampleCount: number;
  averages: ObservatoryAverages;
}

export interface ObservatoryResponse {
  cells: ObservatoryCell[];
}

const round2 = (value: number | null): number =>
  Math.round((value ?? 0) * 100) / 100;

@Injectable()
export class ObservatoryService {
  constructor(private readonly prisma: PrismaService) {}

  async findCells(query: ObservatoryQueryDto): Promise<ObservatoryResponse> {
    const groups = await this.prisma.soilSample.groupBy({
      by: ['h3Index'],
      where: this.buildWhere(query),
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

    return {
      cells: groups.map((group) => ({
        h3Index: group.h3Index,
        sampleCount: group._count,
        averages: {
          ph: round2(group._avg.ph),
          aluminum: round2(group._avg.aluminum),
          calcium: round2(group._avg.calcium),
          magnesium: round2(group._avg.magnesium),
          potassium: round2(group._avg.potassium),
          phosphorus: round2(group._avg.phosphorus),
        },
      })),
    };
  }

  private buildWhere(query: ObservatoryQueryDto): Prisma.SoilSampleWhereInput {
    if (query.h3 === undefined && query.k !== undefined) {
      throw new BadRequestException('k requires an h3 cell');
    }

    const where: Prisma.SoilSampleWhereInput = {
      status: SampleStatus.APPROVED,
    };

    if (query.h3 !== undefined) {
      where.h3Index = { in: this.ring(query.h3, query.k) };
    }

    if (query.phMin !== undefined || query.phMax !== undefined) {
      if (
        query.phMin !== undefined &&
        query.phMax !== undefined &&
        query.phMin > query.phMax
      ) {
        throw new BadRequestException(
          'phMin must be lower than or equal to phMax',
        );
      }
      where.ph = {
        ...(query.phMin !== undefined ? { gte: query.phMin } : {}),
        ...(query.phMax !== undefined ? { lte: query.phMax } : {}),
      };
    }

    const collectedAt = this.collectedAtFilter(query);
    if (collectedAt) {
      where.collectedAt = collectedAt;
    }

    return where;
  }

  private ring(h3: string, k: number | undefined): string[] {
    if (!isValidCell(h3) || getResolution(h3) !== OBSERVATORY_H3_RESOLUTION) {
      throw new BadRequestException(
        'h3 must be a valid resolution-7 H3 cell',
      );
    }
    return gridDisk(h3, k ?? DEFAULT_RING_SIZE);
  }

  private collectedAtFilter(
    query: ObservatoryQueryDto,
  ): Prisma.DateTimeFilter | undefined {
    if (query.from === undefined && query.to === undefined) {
      return undefined;
    }

    const from = query.from === undefined ? undefined : new Date(query.from);
    const to = query.to === undefined ? undefined : new Date(query.to);

    if (from && to && from.getTime() > to.getTime()) {
      throw new BadRequestException(
        'from must be earlier than or equal to to',
      );
    }

    const filter: Prisma.DateTimeFilter = {};
    if (from) {
      filter.gte = from;
    }
    if (to) {
      // A date-only `to` (YYYY-MM-DD) means "through the end of that day"; a
      // plain `lte` at midnight would drop every sample collected after 00:00.
      const toIsDateOnly =
        query.to !== undefined && DATE_ONLY.test(query.to);
      if (toIsDateOnly) {
        filter.lt = new Date(to.getTime() + DAY_MS);
      } else {
        filter.lte = to;
      }
    }
    return filter;
  }
}
