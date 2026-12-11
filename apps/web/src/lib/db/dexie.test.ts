import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SamplePayload } from '@/lib/validation/sample';
import { SampleQueueRepository, SumeDatabase } from './dexie';

let sequence = 0;
let database: SumeDatabase;
let queue: SampleQueueRepository;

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

beforeEach(() => {
  sequence += 1;
  database = new SumeDatabase(`sume-queue-test-${sequence}`);
  queue = new SampleQueueRepository(database);
});

afterEach(async () => {
  await database.delete();
});

describe('SampleQueueRepository', () => {
  it('persists a submitted sample as queued with zero attempts', async () => {
    const item = await queue.enqueue(payload(1));

    expect(item.id).toBeTypeOf('number');
    expect(item).toMatchObject({
      clientSampleId: 'client-1',
      status: 'queued',
      attempts: 0,
      lastError: null,
      syncedAt: null,
    });

    const rows = await queue.list();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ clientSampleId: 'client-1', status: 'queued' });
  });

  it('lists newest first and exposes only queued rows to the sync worker', async () => {
    const first = await queue.enqueue(payload(1));
    const second = await queue.enqueue(payload(2));
    await queue.markFailed(first.id, 'Dados inválidos.');

    const all = await queue.list();
    expect(all.map((row) => row.clientSampleId)).toEqual(['client-2', 'client-1']);

    const pending = await queue.listQueued(10);
    expect(pending.map((row) => row.clientSampleId)).toEqual(['client-2']);
    expect(await queue.countQueued()).toBe(1);

    await queue.markSynced([second.id], new Date('2026-12-10T13:00:00.000Z'));
    expect((await queue.listQueued(10))).toHaveLength(0);
  });

  it('tracks failures, retries and successful syncs', async () => {
    const item = await queue.enqueue(payload(1));

    await queue.markFailed(item.id, 'Dados inválidos.', new Date('2026-12-10T13:00:00.000Z'));
    let [row] = await queue.list();
    expect(row).toMatchObject({
      status: 'failed',
      attempts: 1,
      lastError: 'Dados inválidos.',
    });

    await queue.requeue(item.id);
    [row] = await queue.list();
    expect(row.status).toBe('queued');

    await queue.markRetry(item.id, 'Serviço indisponível.', new Date('2026-12-10T13:05:00.000Z'));
    [row] = await queue.list();
    expect(row).toMatchObject({
      status: 'queued',
      attempts: 2,
      lastError: 'Serviço indisponível.',
    });

    await queue.markSynced([item.id], new Date('2026-12-10T13:10:00.000Z'));
    [row] = await queue.list();
    expect(row).toMatchObject({
      status: 'synced',
      attempts: 2,
      lastError: null,
      syncedAt: '2026-12-10T13:10:00.000Z',
    });
  });

  it('rejects duplicate client sample ids so a retry cannot create a second row', async () => {
    await queue.enqueue(payload(1));

    await expect(queue.enqueue(payload(1))).rejects.toBeTruthy();
    expect(await queue.list()).toHaveLength(1);
  });
});
