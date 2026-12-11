import { sampleQueue, type StoredSample } from '@/lib/db/dexie';
import type { SamplePayload } from '@/lib/validation/sample';
import { ApiError } from '@/services/api-client';
import { samplesService, type SamplesBatchApi } from '@/services/samples';

export const MAX_BATCH_SIZE = 500;

export interface SampleQueueStore {
  listQueued(limit: number): Promise<StoredSample[]>;
  countQueued(): Promise<number>;
  markSynced(ids: number[], at?: Date): Promise<void>;
  markFailed(id: number, message: string, at?: Date): Promise<void>;
  markRetry(id: number, message: string, at?: Date): Promise<void>;
}

export interface SyncResult {
  synced: number;
  failed: number;
  pending: number;
  lastError: string | null;
}

export type CaptureOutcome = 'queued' | 'synced' | 'failed';

export interface CaptureResult {
  item: StoredSample;
  outcome: CaptureOutcome;
  sync: SyncResult | null;
}

export interface CaptureHooks {
  onSaved?: (item: StoredSample) => void;
  onSyncing?: () => void;
}

export interface CaptureDependencies {
  queue: { enqueue(payload: SamplePayload): Promise<StoredSample> };
  engine: { syncNow(): Promise<SyncResult> };
  isOnline: () => boolean;
}

export function syncErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return 'Não foi possível sincronizar. Verifique sua conexão e tente novamente.';
}

function isClientError(error: unknown): boolean {
  return (
    error instanceof ApiError && error.status >= 400 && error.status < 500
  );
}

function toPayload(item: StoredSample): SamplePayload {
  return {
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
  };
}

export class SyncEngine {
  private inFlight: Promise<SyncResult> | null = null;

  constructor(
    private readonly queue: SampleQueueStore,
    private readonly api: SamplesBatchApi,
    private readonly now: () => Date = () => new Date(),
  ) {}

  syncNow(): Promise<SyncResult> {
    if (this.inFlight !== null) {
      return this.inFlight;
    }

    const run = this.run().finally(() => {
      this.inFlight = null;
    });

    this.inFlight = run;
    return run;
  }

  private async run(): Promise<SyncResult> {
    let synced = 0;
    let failed = 0;
    let lastError: string | null = null;

    // Each iteration sends at most MAX_BATCH_SIZE; failures stop the loop so the
    // same rows are not retried blindly inside a single trigger.
    for (let guard = 0; guard < 10_000; guard += 1) {
      const items = await this.queue.listQueued(MAX_BATCH_SIZE);
      if (items.length === 0) break;

      const ids = items.map((item) => item.id);

      try {
        await this.api.ingestBatch(items.map(toPayload));
        await this.queue.markSynced(ids, this.now());
        synced += items.length;
      } catch (error) {
        lastError = syncErrorMessage(error);

        if (isClientError(error)) {
          for (const id of ids) {
            await this.queue.markFailed(id, lastError, this.now());
          }
          failed += items.length;
        } else {
          for (const id of ids) {
            await this.queue.markRetry(id, lastError, this.now());
          }
        }
        break;
      }
    }

    return {
      synced,
      failed,
      pending: await this.queue.countQueued(),
      lastError,
    };
  }
}

export async function submitCapture(
  payload: SamplePayload,
  dependencies: CaptureDependencies,
  hooks: CaptureHooks = {},
): Promise<CaptureResult> {
  const item = await dependencies.queue.enqueue(payload);
  hooks.onSaved?.(item);

  if (!dependencies.isOnline()) {
    return { item, outcome: 'queued', sync: null };
  }

  hooks.onSyncing?.();
  const sync = await dependencies.engine.syncNow();

  if (sync.failed > 0) {
    return { item, outcome: 'failed', sync };
  }

  return {
    item,
    outcome: sync.pending > 0 ? 'queued' : 'synced',
    sync,
  };
}

export const syncEngine = new SyncEngine(sampleQueue, samplesService);
