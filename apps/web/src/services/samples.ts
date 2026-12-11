import type { ApiClient } from './api-client';
import { apiClient } from './auth';
import type { SamplePayload } from '@/lib/validation/sample';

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

  ingestBatch(samples: SamplePayload[]): Promise<BatchIngestResult> {
    return this.client.post<BatchIngestResult>('/samples/batch', { samples });
  }
}

export const samplesService = new SamplesService(apiClient);
