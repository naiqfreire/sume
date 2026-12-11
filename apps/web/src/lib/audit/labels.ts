/**
 * Presentation metadata and formatting for the technical audit screens.
 * Business rules live here (not in page components) so they stay testable.
 */

export const SAMPLE_STATUSES = [
  'PENDING_VALIDATION',
  'APPROVED',
  'REJECTED',
] as const;

export type SampleStatus = (typeof SAMPLE_STATUSES)[number];

export const SAMPLE_STATUS_LABELS: Record<SampleStatus, string> = {
  PENDING_VALIDATION: 'Pendente',
  APPROVED: 'Aprovada',
  REJECTED: 'Rejeitada',
};

export const SAMPLE_STATUS_DESCRIPTIONS: Record<SampleStatus, string> = {
  PENDING_VALIDATION: 'Aguardando validação técnica.',
  APPROVED: 'Aprovada e incluída no observatório público.',
  REJECTED: 'Rejeitada e fora das estatísticas públicas.',
};

/** Matches the tones available on `Badge` without importing the component. */
export const SAMPLE_STATUS_TONES: Record<
  SampleStatus,
  'warning' | 'success' | 'danger'
> = {
  PENDING_VALIDATION: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
};

export const AUDIT_DECISIONS = ['APPROVED', 'REJECTED'] as const;

export type AuditDecision = (typeof AUDIT_DECISIONS)[number];

export const AUDIT_DECISION_LABELS: Record<AuditDecision, string> = {
  APPROVED: 'Aprovar',
  REJECTED: 'Rejeitar',
};

export const AUDIT_CONFIRM_LABELS: Record<AuditDecision, string> = {
  APPROVED: 'Confirmar aprovação',
  REJECTED: 'Confirmar rejeição',
};

export const AUDIT_NOTE_MAX_LENGTH = 1000;

export function isSampleStatus(value: unknown): value is SampleStatus {
  return (
    typeof value === 'string' &&
    (SAMPLE_STATUSES as readonly string[]).includes(value)
  );
}

export function isAuditDecision(value: unknown): value is AuditDecision {
  return (
    typeof value === 'string' &&
    (AUDIT_DECISIONS as readonly string[]).includes(value)
  );
}

/** The API treats an absent note as "no note", so blanks are dropped. */
export function normalizeAuditNote(
  note: string | null | undefined,
): string | undefined {
  const trimmed = (note ?? '').trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

export function validateAuditNote(note: string): string | null {
  if (note.trim().length > AUDIT_NOTE_MAX_LENGTH) {
    return `A observação deve ter no máximo ${AUDIT_NOTE_MAX_LENGTH} caracteres.`;
  }
  return null;
}

export const SAMPLE_METRIC_FIELDS = [
  'ph',
  'aluminum',
  'calcium',
  'magnesium',
  'potassium',
  'phosphorus',
] as const;

export type SampleMetricField = (typeof SAMPLE_METRIC_FIELDS)[number];

export const SAMPLE_METRIC_LABELS: Record<SampleMetricField, string> = {
  ph: 'pH',
  aluminum: 'Alumínio (Al)',
  calcium: 'Cálcio (Ca)',
  magnesium: 'Magnésio (Mg)',
  potassium: 'Potássio (K)',
  phosphorus: 'Fósforo (P)',
};

/** Fixed timezone keeps SSR and the browser rendering the same string. */
const DATE_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'America/Belem',
});

const NUMBER_FORMATTER = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

export function formatSampleDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Data inválida';

  const parts = DATE_FORMATTER.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((item) => item.type === type)?.value ?? '';

  return `${part('day')}/${part('month')}/${part('year')} às ${part('hour')}:${part('minute')}`;
}

export function formatMetric(value: number): string {
  return Number.isFinite(value) ? NUMBER_FORMATTER.format(value) : '—';
}

const COORDINATE_FORMATTER = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});

export function formatCoordinate(value: number): string {
  return Number.isFinite(value) ? COORDINATE_FORMATTER.format(value) : '—';
}

/** "latitude, longitude" for the admin-only review screen (never public). */
export function formatCoordinates(latitude: number, longitude: number): string {
  return `${formatCoordinate(latitude)}, ${formatCoordinate(longitude)}`;
}
