import {
  isSampleStatus,
  normalizeAuditNote,
  SAMPLE_STATUSES,
  type AuditDecision,
  type SampleStatus,
} from '@/lib/audit/labels';
import type { SamplePayload } from '@/lib/validation/sample';
import type { ApiClient } from './api-client';
import { apiClient } from './auth';

/** The API caps the queue at 100 rows per status; mirror it on the client. */
export const SAMPLES_PAGE_LIMIT = 100;

/**
 * Audit view model. Coordinates are included because the audit screens are
 * ADMIN-only (FR03) and reviewers need the sampling location; the public
 * observatory endpoint never returns them (LGPD / FR04).
 */
export interface AuditSample {
  id: string;
  clientSampleId: string;
  ph: number;
  aluminum: number;
  calcium: number;
  magnesium: number;
  potassium: number;
  phosphorus: number;
  latitude: number;
  longitude: number;
  h3Index: string;
  status: SampleStatus;
  collectedAt: string;
  reviewedAt: string | null;
  reviewerNote: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Wire shape returned by the API. */
export interface RawAuditSample extends Omit<AuditSample, 'status'> {
  status: string;
}

function toAuditSample(raw: RawAuditSample): AuditSample {
  if (!isSampleStatus(raw.status)) {
    throw new Error(`Status de amostra desconhecido: ${raw.status}`);
  }

  return {
    id: raw.id,
    clientSampleId: raw.clientSampleId,
    ph: raw.ph,
    aluminum: raw.aluminum,
    calcium: raw.calcium,
    magnesium: raw.magnesium,
    potassium: raw.potassium,
    phosphorus: raw.phosphorus,
    latitude: raw.latitude,
    longitude: raw.longitude,
    h3Index: raw.h3Index,
    status: raw.status,
    collectedAt: raw.collectedAt,
    reviewedAt: raw.reviewedAt,
    reviewerNote: raw.reviewerNote,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export interface BatchIngestResult {
  received: number;
  created: number;
  skipped: number;
}

export interface SamplesBatchApi {
  ingestBatch(samples: SamplePayload[]): Promise<BatchIngestResult>;
}

export class SamplesService implements SamplesBatchApi {
  constructor(private readonly client: ApiClient) {}

  async ingestBatch(samples: SamplePayload[]): Promise<BatchIngestResult> {
    return this.client.post<BatchIngestResult>('/samples/batch', { samples });
  }

  async listByStatus(status: SampleStatus): Promise<AuditSample[]> {
    const payload = await this.client.get<RawAuditSample[] | unknown>(
      `/samples?status=${status}`,
    );

    if (!Array.isArray(payload)) return [];

    return (payload as RawAuditSample[])
      .slice(0, SAMPLES_PAGE_LIMIT)
      .map(toAuditSample);
  }

  /**
   * The backend has no `GET /samples/:id` yet, so deep links resolve the row
   * from the three status pages. Samples outside the 100-row window are
   * reported as not found.
   */
  async getById(id: string): Promise<AuditSample | null> {
    const pages = await Promise.all(
      SAMPLE_STATUSES.map((status) => this.listByStatus(status)),
    );

    return pages.flat().find((sample) => sample.id === id) ?? null;
  }

  async audit(
    id: string,
    decision: AuditDecision,
    note?: string,
  ): Promise<AuditSample> {
    const normalized = normalizeAuditNote(note);
    const body: { decision: AuditDecision; note?: string } = { decision };
    if (normalized !== undefined) body.note = normalized;

    const updated = await this.client.patch<RawAuditSample>(
      `/samples/${id}/audit`,
      body,
    );

    return toAuditSample(updated);
  }
}

export const samplesService = new SamplesService(apiClient);
