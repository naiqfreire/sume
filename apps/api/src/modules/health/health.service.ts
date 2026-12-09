import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import type { HealthResponse } from './health.response.js';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthResponse> {
    const timestamp = new Date().toISOString();
    try {
      const rows = await this.prisma.$queryRaw<Array<{ version: string }>>`
        SELECT PostGIS_Version() AS version
      `;
      const version = rows[0]?.version;
      if (!version) {
        throw new Error('PostGIS version unavailable');
      }
      return { status: 'ok', database: { status: 'up', postgis: version }, timestamp };
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        database: { status: 'down' },
        timestamp,
      });
    }
  }
}
