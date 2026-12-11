import { describe, expect, it } from 'vitest';
import {
  AUDIT_NOTE_MAX_LENGTH,
  formatCoordinate,
  formatCoordinates,
  formatMetric,
  formatSampleDate,
  isAuditDecision,
  isSampleStatus,
  normalizeAuditNote,
  SAMPLE_METRIC_FIELDS,
  SAMPLE_METRIC_LABELS,
  SAMPLE_STATUSES,
  SAMPLE_STATUS_LABELS,
  SAMPLE_STATUS_TONES,
  validateAuditNote,
} from './labels';

describe('sample status metadata', () => {
  it('labels every status in pt-BR with the tone from the design system', () => {
    expect(SAMPLE_STATUSES).toEqual([
      'PENDING_VALIDATION',
      'APPROVED',
      'REJECTED',
    ]);
    expect(SAMPLE_STATUS_LABELS.PENDING_VALIDATION).toBe('Pendente');
    expect(SAMPLE_STATUS_LABELS.APPROVED).toBe('Aprovada');
    expect(SAMPLE_STATUS_LABELS.REJECTED).toBe('Rejeitada');

    expect(SAMPLE_STATUS_TONES).toEqual({
      PENDING_VALIDATION: 'warning',
      APPROVED: 'success',
      REJECTED: 'danger',
    });
  });

  it('recognizes only known status and decision values', () => {
    expect(isSampleStatus('APPROVED')).toBe(true);
    expect(isSampleStatus('ARCHIVED')).toBe(false);
    expect(isSampleStatus(null)).toBe(false);

    expect(isAuditDecision('REJECTED')).toBe(true);
    expect(isAuditDecision('PENDING_VALIDATION')).toBe(false);
  });
});

describe('audit note', () => {
  it('trims the note and drops it when only whitespace remains', () => {
    expect(normalizeAuditNote('  pH fora da faixa  ')).toBe('pH fora da faixa');
    expect(normalizeAuditNote('   ')).toBeUndefined();
    expect(normalizeAuditNote(undefined)).toBeUndefined();
    expect(normalizeAuditNote(null)).toBeUndefined();
  });

  it('accepts notes up to the API limit and rejects longer ones', () => {
    expect(validateAuditNote('x'.repeat(AUDIT_NOTE_MAX_LENGTH))).toBeNull();
    expect(validateAuditNote('')).toBeNull();
    expect(validateAuditNote('x'.repeat(AUDIT_NOTE_MAX_LENGTH + 1))).toBe(
      'A observação deve ter no máximo 1000 caracteres.',
    );
  });
});

describe('metric metadata', () => {
  it('keeps the six API metrics in display order', () => {
    expect(SAMPLE_METRIC_FIELDS).toEqual([
      'ph',
      'aluminum',
      'calcium',
      'magnesium',
      'potassium',
      'phosphorus',
    ]);
    expect(SAMPLE_METRIC_LABELS.ph).toBe('pH');
    expect(SAMPLE_METRIC_LABELS.phosphorus).toBe('Fósforo (P)');
  });
});

describe('formatting', () => {
  it('formats the collection date in pt-BR at the region timezone', () => {
    expect(formatSampleDate('2026-12-10T17:30:00.000Z')).toBe(
      '10/12/2026 às 14:30',
    );
  });

  it('flags an unparsable date instead of throwing', () => {
    expect(formatSampleDate('nao-e-uma-data')).toBe('Data inválida');
  });

  it('formats metrics with a decimal comma', () => {
    expect(formatMetric(5)).toBe('5,0');
    expect(formatMetric(6.85)).toBe('6,85');
    expect(formatMetric(Number.NaN)).toBe('—');
  });

  it('formats coordinates with four pt-BR decimal places', () => {
    expect(formatCoordinate(-6.0674)).toBe('-6,0674');
    expect(formatCoordinates(-6.0674, -49.9021)).toBe('-6,0674, -49,9021');
    expect(formatCoordinate(Number.NaN)).toBe('—');
  });
});
