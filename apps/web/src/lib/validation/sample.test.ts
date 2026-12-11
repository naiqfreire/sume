import { describe, expect, it } from 'vitest';
import {
  currentDateTimeLocal,
  emptySampleForm,
  toSamplePayload,
  validateSampleForm,
  type SampleFormValues,
} from './sample';

const VALID_FORM: SampleFormValues = {
  ph: '6.5',
  aluminum: '0.1',
  calcium: '2.4',
  magnesium: '0.8',
  potassium: '0.12',
  phosphorus: '8',
  latitude: '-6.0678',
  longitude: '-49.9022',
  collectedAt: '2026-12-10T09:30',
};

describe('validateSampleForm', () => {
  it('accepts boundary values for pH, nutrients and coordinates', () => {
    expect(
      validateSampleForm({
        ...VALID_FORM,
        ph: '14',
        aluminum: '0',
        latitude: '-90',
        longitude: '180',
      }),
    ).toEqual({});

    expect(validateSampleForm({ ...VALID_FORM, ph: '0', latitude: '90', longitude: '-180' })).toEqual(
      {},
    );
  });

  it('accepts pt-BR comma decimals', () => {
    expect(validateSampleForm({ ...VALID_FORM, ph: '6,5', phosphorus: '8,25' })).toEqual({});
  });

  it('rejects pH outside 0–14', () => {
    expect(validateSampleForm({ ...VALID_FORM, ph: '14.1' }).ph).toBe(
      'Informe um pH entre 0 e 14.',
    );
    expect(validateSampleForm({ ...VALID_FORM, ph: '-0,1' }).ph).toBe(
      'Informe um pH entre 0 e 14.',
    );
  });

  it('rejects negative nutrient values and empty numbers', () => {
    expect(validateSampleForm({ ...VALID_FORM, aluminum: '-1' }).aluminum).toBe(
      'Informe um valor maior ou igual a zero para alumínio.',
    );
    expect(validateSampleForm({ ...VALID_FORM, potassium: '' }).potassium).toBe(
      'Informe o potássio.',
    );
  });

  it('requires both coordinates and their ranges', () => {
    const missing = validateSampleForm({
      ...VALID_FORM,
      latitude: '',
      longitude: '',
    });
    expect(missing.latitude).toBe('Informe a latitude.');
    expect(missing.longitude).toBe('Informe a longitude.');

    const outOfRange = validateSampleForm({
      ...VALID_FORM,
      latitude: '91',
      longitude: '-181',
    });
    expect(outOfRange.latitude).toBe('Informe uma latitude entre -90 e 90.');
    expect(outOfRange.longitude).toBe('Informe uma longitude entre -180 e 180.');
  });

  it('requires a valid collection date', () => {
    expect(validateSampleForm({ ...VALID_FORM, collectedAt: '' }).collectedAt).toBe(
      'Informe a data e hora da coleta.',
    );
    expect(
      validateSampleForm({ ...VALID_FORM, collectedAt: 'not-a-date' }).collectedAt,
    ).toBe('Data e hora inválidas.');
  });
});

describe('toSamplePayload', () => {
  it('converts form strings into the API payload and keeps the client id', () => {
    const payload = toSamplePayload(VALID_FORM, 'client-123');

    expect(payload).toMatchObject({
      clientSampleId: 'client-123',
      ph: 6.5,
      phosphorus: 8,
      latitude: -6.0678,
      longitude: -49.9022,
    });
    expect(payload.collectedAt).toBe(
      new Date('2026-12-10T09:30').toISOString(),
    );
  });

  it('parses comma decimals', () => {
    expect(toSamplePayload({ ...VALID_FORM, ph: '6,5' }, 'id').ph).toBe(6.5);
  });
});

describe('emptySampleForm', () => {
  it('starts empty so the date can be filled on the client', () => {
    expect(emptySampleForm()).toEqual({
      ph: '',
      aluminum: '',
      calcium: '',
      magnesium: '',
      potassium: '',
      phosphorus: '',
      latitude: '',
      longitude: '',
      collectedAt: '',
    });
  });

  it('formats the current date as a datetime-local value', () => {
    expect(currentDateTimeLocal(new Date('2026-12-10T09:05:00'))).toBe(
      '2026-12-10T09:05',
    );
  });
});
