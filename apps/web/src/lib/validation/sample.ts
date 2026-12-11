export interface SampleFormValues {
  ph: string;
  aluminum: string;
  calcium: string;
  magnesium: string;
  potassium: string;
  phosphorus: string;
  latitude: string;
  longitude: string;
  collectedAt: string;
}

export type SampleField = keyof SampleFormValues;

export type SampleFormErrors = Partial<Record<SampleField, string>>;

export interface SamplePayload {
  clientSampleId: string;
  ph: number;
  aluminum: number;
  calcium: number;
  magnesium: number;
  potassium: number;
  phosphorus: number;
  latitude: number;
  longitude: number;
  collectedAt: string;
}

type NutrientField = 'aluminum' | 'calcium' | 'magnesium' | 'potassium' | 'phosphorus';

const NUTRIENTS: ReadonlyArray<{ field: NutrientField; label: string }> = [
  { field: 'aluminum', label: 'alumínio' },
  { field: 'calcium', label: 'cálcio' },
  { field: 'magnesium', label: 'magnésio' },
  { field: 'potassium', label: 'potássio' },
  { field: 'phosphorus', label: 'fósforo' },
];

function parseDecimal(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (normalized.length === 0) return null;

  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function requiredNumber(raw: string, field: string): number {
  const value = parseDecimal(raw);
  if (value === null) {
    throw new Error(`Valor inválido para ${field}.`);
  }
  return value;
}

export function emptySampleForm(): SampleFormValues {
  return {
    ph: '',
    aluminum: '',
    calcium: '',
    magnesium: '',
    potassium: '',
    phosphorus: '',
    latitude: '',
    longitude: '',
    collectedAt: '',
  };
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function currentDateTimeLocal(date = new Date()): string {
  return [
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  ].join('T');
}

export function validateSampleForm(values: SampleFormValues): SampleFormErrors {
  const errors: SampleFormErrors = {};

  if (values.ph.trim().length === 0) {
    errors.ph = 'Informe o pH.';
  } else {
    const ph = parseDecimal(values.ph);
    if (ph === null || ph < 0 || ph > 14) {
      errors.ph = 'Informe um pH entre 0 e 14.';
    }
  }

  for (const { field, label } of NUTRIENTS) {
    const raw = values[field];
    if (raw.trim().length === 0) {
      errors[field] = `Informe o ${label}.`;
      continue;
    }

    const value = parseDecimal(raw);
    if (value === null) {
      errors[field] = `Informe um valor numérico para ${label}.`;
    } else if (value < 0) {
      errors[field] = `Informe um valor maior ou igual a zero para ${label}.`;
    }
  }

  if (values.latitude.trim().length === 0) {
    errors.latitude = 'Informe a latitude.';
  } else {
    const latitude = parseDecimal(values.latitude);
    if (latitude === null || latitude < -90 || latitude > 90) {
      errors.latitude = 'Informe uma latitude entre -90 e 90.';
    }
  }

  if (values.longitude.trim().length === 0) {
    errors.longitude = 'Informe a longitude.';
  } else {
    const longitude = parseDecimal(values.longitude);
    if (longitude === null || longitude < -180 || longitude > 180) {
      errors.longitude = 'Informe uma longitude entre -180 e 180.';
    }
  }

  if (values.collectedAt.trim().length === 0) {
    errors.collectedAt = 'Informe a data e hora da coleta.';
  } else if (Number.isNaN(new Date(values.collectedAt).getTime())) {
    errors.collectedAt = 'Data e hora inválidas.';
  }

  return errors;
}

export function toSamplePayload(
  values: SampleFormValues,
  clientSampleId: string,
): SamplePayload {
  return {
    clientSampleId,
    ph: requiredNumber(values.ph, 'pH'),
    aluminum: requiredNumber(values.aluminum, 'alumínio'),
    calcium: requiredNumber(values.calcium, 'cálcio'),
    magnesium: requiredNumber(values.magnesium, 'magnésio'),
    potassium: requiredNumber(values.potassium, 'potássio'),
    phosphorus: requiredNumber(values.phosphorus, 'fósforo'),
    latitude: requiredNumber(values.latitude, 'latitude'),
    longitude: requiredNumber(values.longitude, 'longitude'),
    collectedAt: new Date(values.collectedAt).toISOString(),
  };
}

export function newClientSampleId(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }

  return `sample-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
