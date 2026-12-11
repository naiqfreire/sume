import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SampleQueueRepository, SumeDatabase } from '@/lib/db/dexie';
import type { SamplePayload } from '@/lib/validation/sample';
import { ApiError } from '@/services/api-client';
import { MAX_BATCH_SIZE, SyncEngine, submitCapture } from './engine';

interface BatchResult {
  received: number;
  created: number;
  skipped: number;
}

function payload(index: number): SamplePayload {
  return {
    clientSampleId: `client-${index}`,
    ph: 6.5,
    aluminum: 0.1,
    calcium: 2.4,
    magnesium: 0.8,
    potassium: 0.12,
    phosphorus: 8,
    latitude: -6.0678,
    longitude: -49.9022,
    collectedAt: '2026-12-10T12:30:00.000Z',
  };
}

function success(samples: SamplePayload[]): BatchResult {
  return { received: samples.length, created: samples.length, skipped: 0 };
}

let sequence = 0;
let database: SumeDatabase;
let queue: SampleQueueRepository;

beforeEach(() => {
  sequence += 1;
  database = new SumeDatabase(`sume-sync-test-${sequence}`);
  queue = new SampleQueueRepository(database);
});

afterEach(async () => {
  await database.delete();
});

describe('submitCapture', () => {
  it('persists exactly one row offline and performs no network call', async () => {
    const api = { ingestBatch: vi.fn(async (samples: SamplePayload[]) => success(samples)) };
    const engine = new SyncEngine(queue, api);

    const result = await submitCapture(payload(1), {
      queue,
      engine,
      isOnline: () => false,
    });

    expect(result.outcome).toBe('queued');
    expect(result.sync).toBeNull();
    expect(api.ingestBatch).not.toHaveBeenCalled();

    const rows = await queue.list();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      clientSampleId: 'client-1',
      status: 'queued',
      attempts: 0,
    });
  });

  it('syncs after saving when the device is online', async () => {
    const api = { ingestBatch: vi.fn(async (samples: SamplePayload[]) => success(samples)) };
    const engine = new SyncEngine(queue, api);

    const result = await submitCapture(payload(1), {
      queue,
      engine,
      isOnline: () => true,
    });

    expect(result.outcome).toBe('synced');
    expect(api.ingestBatch).toHaveBeenCalledTimes(1);
    expect((await queue.list())[0].status).toBe('synced');
  });
});

describe('SyncEngine', () => {
  it('sends batches of at most 500 samples', async () => {
    const batches: number[] = [];
    const api = {
      ingestBatch: vi.fn(async (samples: SamplePayload[]) => {
        batches.push(samples.length);
        return success(samples);
      }),
    };
    const engine = new SyncEngine(queue, api);

    for (let index = 0; index <= MAX_BATCH_SIZE; index += 1) {
      await queue.enqueue(payload(index));
    }

    const result = await engine.syncNow();

    expect(batches).toEqual([MAX_BATCH_SIZE, 1]);
    expect(result).toMatchObject({ synced: MAX_BATCH_SIZE + 1, failed: 0, pending: 0 });
    expect((await queue.list()).every((row) => row.status === 'synced')).toBe(true);
  });

  it('marks items synced only after the API succeeds', async () => {
    const api = {
      ingestBatch: vi
        .fn()
        .mockRejectedValue(new ApiError(500, 'Erro no servidor. Tente novamente em instantes.')),
    };
    const engine = new SyncEngine(queue, api);
    await queue.enqueue(payload(1));

    await engine.syncNow();

    const [row] = await queue.list();
    expect(row).toMatchObject({
      status: 'queued',
      attempts: 1,
      lastError: 'Erro no servidor. Tente novamente em instantes.',
    });
  });

  it('reuses the same clientSampleId when retrying after a network or server error', async () => {
    const api = {
      ingestBatch: vi
        .fn()
        .mockRejectedValueOnce(new ApiError(503, 'Serviço indisponível. Tente novamente em instantes.'))
        .mockImplementationOnce(async (samples: SamplePayload[]) => success(samples)),
    };
    const engine = new SyncEngine(queue, api);
    await queue.enqueue(payload(7));

    await engine.syncNow();
    expect((await queue.list())[0]).toMatchObject({
      clientSampleId: 'client-7',
      status: 'queued',
      attempts: 1,
    });

    await engine.syncNow();

    expect(api.ingestBatch).toHaveBeenCalledTimes(2);
    expect(api.ingestBatch).toHaveBeenLastCalledWith([
      expect.objectContaining({ clientSampleId: 'client-7' }),
    ]);
    expect((await queue.list())[0]).toMatchObject({
      clientSampleId: 'client-7',
      status: 'synced',
    });
  });

  it('marks 4xx responses as failed and keeps the API message', async () => {
    const api = {
      ingestBatch: vi
        .fn()
        .mockRejectedValue(new ApiError(422, 'Dados inválidos. Revise os campos e tente novamente.')),
    };
    const engine = new SyncEngine(queue, api);
    await queue.enqueue(payload(1));

    await engine.syncNow();

    const [row] = await queue.list();
    expect(row).toMatchObject({
      status: 'failed',
      attempts: 1,
      lastError: 'Dados inválidos. Revise os campos e tente novamente.',
    });
    expect(await queue.countQueued()).toBe(0);
  });

  it('never syncs the same item twice when two triggers run together', async () => {
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const api = {
      ingestBatch: vi.fn(async (samples: SamplePayload[]) => {
        await gate;
        return success(samples);
      }),
    };
    const engine = new SyncEngine(queue, api);
    await queue.enqueue(payload(1));

    const first = engine.syncNow();
    const second = engine.syncNow();

    await vi.waitFor(() => expect(api.ingestBatch).toHaveBeenCalledTimes(1));
    release?.();

    const [firstResult, secondResult] = await Promise.all([first, second]);
    expect(firstResult.synced).toBe(1);
    expect(secondResult.synced).toBe(1);
    expect(api.ingestBatch).toHaveBeenCalledTimes(1);
    expect((await queue.list())[0].status).toBe('synced');
  });
});
