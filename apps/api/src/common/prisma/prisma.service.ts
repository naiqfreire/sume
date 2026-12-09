import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import type { PoolConfig } from 'pg';
import { PrismaClient } from '../../generated/prisma/client.js';

const DEFAULT_QUERY_TIMEOUT_MS = 5000;

function readQueryTimeoutMs(config: ConfigService): number {
  const raw = config.get<string>('DB_QUERY_TIMEOUT_MS');
  if (raw === undefined) {
    return DEFAULT_QUERY_TIMEOUT_MS;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_QUERY_TIMEOUT_MS;
}

export function createPrismaPoolConfig(config: ConfigService): PoolConfig {
  const queryTimeoutMs = readQueryTimeoutMs(config);
  return {
    connectionString: config.getOrThrow<string>('DATABASE_URL'),
    connectionTimeoutMillis: 5000,
    // Bounds a query already running on an established connection, which
    // connectionTimeoutMillis does not cover. Without it a stalled database
    // makes GET /health hang instead of returning 503.
    query_timeout: queryTimeoutMs,
    statement_timeout: queryTimeoutMs,
  };
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(config: ConfigService) {
    super({ adapter: new PrismaPg(createPrismaPoolConfig(config)) });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
