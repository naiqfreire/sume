import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import type { SoilSample } from '../../generated/prisma/client.js';
import { SampleStatus } from '../../generated/prisma/enums.js';
import {
  AuditDecision,
  type AuditSampleDto,
} from './dto/audit-sample.dto.js';
import type { CreateSampleBatchDto } from './dto/create-sample-batch.dto.js';
import { SampleH3Service } from './sample-h3.service.js';

export interface BatchIngestResult {
  received: number;
  created: number;
  skipped: number;
}

@Injectable()
export class SamplesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly h3: SampleH3Service,
  ) {}

  async ingestBatch(dto: CreateSampleBatchDto): Promise<BatchIngestResult> {
    const data = dto.samples.map((item) => ({
      clientSampleId: item.clientSampleId,
      ph: item.ph,
      aluminum: item.aluminum,
      calcium: item.calcium,
      magnesium: item.magnesium,
      potassium: item.potassium,
      phosphorus: item.phosphorus,
      latitude: item.latitude,
      longitude: item.longitude,
      collectedAt: item.collectedAt,
      h3Index: this.h3.toCell(item.latitude, item.longitude),
      status: SampleStatus.PENDING_VALIDATION,
    }));

    const result = await this.prisma.soilSample.createMany({
      data,
      skipDuplicates: true,
    });

    return {
      received: dto.samples.length,
      created: result.count,
      skipped: dto.samples.length - result.count,
    };
  }

  listQueue(status: SampleStatus): Promise<SoilSample[]> {
    return this.prisma.soilSample.findMany({
      where: { status },
      orderBy: { collectedAt: 'asc' },
      take: 100,
    });
  }

  async audit(id: string, dto: AuditSampleDto): Promise<SoilSample> {
    const existing = await this.prisma.soilSample.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Soil sample not found');
    }

    const updated = await this.prisma.soilSample.updateMany({
      where: { id, status: SampleStatus.PENDING_VALIDATION },
      data: {
        status:
          dto.decision === AuditDecision.APPROVED
            ? SampleStatus.APPROVED
            : SampleStatus.REJECTED,
        reviewedAt: new Date(),
        reviewerNote: dto.note ?? null,
      },
    });

    if (updated.count === 0) {
      throw new ConflictException('Soil sample already reviewed');
    }

    return this.prisma.soilSample.findUniqueOrThrow({ where: { id } });
  }
}
