import Dexie, { type Table } from 'dexie';
import type { SamplePayload } from '@/lib/validation/sample';

export type SampleQueueStatus = 'queued' | 'synced' | 'failed';

export interface SampleQueueItem extends SamplePayload {
  id?: number;
  status: SampleQueueStatus;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
  syncedAt: string | null;
}

export type StoredSample = SampleQueueItem & { id: number };

export class SumeDatabase extends Dexie {
  readonly sampleQueue: Table<SampleQueueItem, number>;

  constructor(name = 'sume') {
    super(name);
    this.version(1).stores({
      sampleQueue: '++id, &clientSampleId, status, createdAt',
    });
    this.sampleQueue = this.table<SampleQueueItem, number>('sampleQueue');
  }
}

export class SampleQueueRepository {
  constructor(private readonly database: SumeDatabase) {}

  async enqueue(payload: SamplePayload, now = new Date()): Promise<StoredSample> {
    const timestamp = now.toISOString();
    const item: SampleQueueItem = {
      ...payload,
      status: 'queued',
      attempts: 0,
      lastError: null,
      createdAt: timestamp,
      updatedAt: timestamp,
      syncedAt: null,
    };

    const id = await this.database.sampleQueue.add(item);
    return { ...item, id };
  }

  list(): Promise<StoredSample[]> {
    return this.database.sampleQueue
      .orderBy('id')
      .reverse()
      .toArray() as Promise<StoredSample[]>;
  }

  listQueued(limit = 500): Promise<StoredSample[]> {
    return this.database.sampleQueue
      .where('status')
      .equals('queued')
      .limit(limit)
      .toArray() as Promise<StoredSample[]>;
  }

  countQueued(): Promise<number> {
    return this.database.sampleQueue.where('status').equals('queued').count();
  }

  async markSynced(ids: number[], now = new Date()): Promise<void> {
    if (ids.length === 0) return;
    const timestamp = now.toISOString();

    await this.database.sampleQueue
      .where('id')
      .anyOf(ids)
      .modify({
        status: 'synced',
        lastError: null,
        updatedAt: timestamp,
        syncedAt: timestamp,
      });
  }

  async markFailed(id: number, message: string, now = new Date()): Promise<void> {
    await this.database.sampleQueue
      .where('id')
      .equals(id)
      .modify((item) => {
        item.status = 'failed';
        item.attempts += 1;
        item.lastError = message;
        item.updatedAt = now.toISOString();
      });
  }

  async markRetry(id: number, message: string, now = new Date()): Promise<void> {
    await this.database.sampleQueue
      .where('id')
      .equals(id)
      .modify((item) => {
        item.status = 'queued';
        item.attempts += 1;
        item.lastError = message;
        item.updatedAt = now.toISOString();
      });
  }

  async requeue(id: number, now = new Date()): Promise<void> {
    await this.database.sampleQueue.where('id').equals(id).modify({
      status: 'queued',
      updatedAt: now.toISOString(),
    });
  }
}

export const db = new SumeDatabase();

export const sampleQueue = new SampleQueueRepository(db);
