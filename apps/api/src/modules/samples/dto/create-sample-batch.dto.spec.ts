import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateSampleBatchDto } from './create-sample-batch.dto.js';

const validItem = {
  clientSampleId: 'client-sample-1',
  ph: 5.5,
  aluminum: 0.4,
  calcium: 2.1,
  magnesium: 0.9,
  potassium: 0.3,
  phosphorus: 12,
  latitude: -6.0678,
  longitude: -49.902,
  collectedAt: '2026-12-01T10:00:00.000Z',
};

const validPayload = { samples: [validItem] };

const errorsFor = (payload: Record<string, unknown>) =>
  validate(plainToInstance(CreateSampleBatchDto, payload));

const hasSamplesError = async (
  payload: Record<string, unknown>,
): Promise<boolean> =>
  (await errorsFor(payload)).some((error) => error.property === 'samples');

const batchWith = (overrides: Record<string, unknown>) => ({
  samples: [{ ...validItem, ...overrides }],
});

describe('CreateSampleBatchDto', () => {
  it('accepts a valid batch and transforms collectedAt to a Date', async () => {
    await expect(errorsFor(validPayload)).resolves.toHaveLength(0);

    const dto = plainToInstance(CreateSampleBatchDto, validPayload);

    expect(dto.samples[0].collectedAt).toBeInstanceOf(Date);
    expect(dto.samples[0].collectedAt.toISOString()).toBe(
      '2026-12-01T10:00:00.000Z',
    );
  });

  it('accepts a batch of exactly 500 items', async () => {
    const payload = {
      samples: Array.from({ length: 500 }, (_, index) => ({
        ...validItem,
        clientSampleId: `client-sample-${index}`,
      })),
    };

    await expect(errorsFor(payload)).resolves.toHaveLength(0);
  });

  it.each([
    ['ph above 14', { ph: 14.1 }],
    ['negative ph', { ph: -0.1 }],
    ['negative aluminum', { aluminum: -1 }],
    ['negative calcium', { calcium: -1 }],
    ['negative magnesium', { magnesium: -1 }],
    ['negative potassium', { potassium: -1 }],
    ['negative phosphorus', { phosphorus: -1 }],
    ['latitude above 90', { latitude: 90.1 }],
    ['latitude below -90', { latitude: -90.1 }],
    ['longitude above 180', { longitude: 180.1 }],
    ['longitude below -180', { longitude: -180.1 }],
    ['empty clientSampleId', { clientSampleId: '' }],
    [
      'clientSampleId longer than 100 chars',
      { clientSampleId: 'a'.repeat(101) },
    ],
    ['invalid collectedAt', { collectedAt: 'not-a-date' }],
    ['string ph', { ph: '5.5' }],
  ])('rejects an item with %s', async (_label, overrides) => {
    await expect(hasSamplesError(batchWith(overrides))).resolves.toBe(true);
  });

  it('rejects an item with a missing nutrient', async () => {
    const { potassium: _potassium, ...withoutPotassium } = validItem;

    await expect(
      hasSamplesError({ samples: [withoutPotassium] }),
    ).resolves.toBe(true);
  });

  it('rejects an empty batch', async () => {
    await expect(hasSamplesError({ samples: [] })).resolves.toBe(true);
  });

  it('rejects a batch with more than 500 items', async () => {
    const payload = {
      samples: Array.from({ length: 501 }, (_, index) => ({
        ...validItem,
        clientSampleId: `client-sample-${index}`,
      })),
    };

    await expect(hasSamplesError(payload)).resolves.toBe(true);
  });

  it('rejects a missing samples field', async () => {
    await expect(hasSamplesError({})).resolves.toBe(true);
  });

  it('rejects a non-array samples field', async () => {
    await expect(hasSamplesError({ samples: validItem })).resolves.toBe(true);
  });
});
