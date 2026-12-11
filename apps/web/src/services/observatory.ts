import {
  buildObservatoryQuery,
  validateObservatoryFilters,
  type ObservatoryFilters,
  type ObservatoryResponse,
} from '../lib/h3/observatory';

/**
 * Minimal client surface used by this service. The shared `ApiClient`
 * (`services/api-client.ts`) satisfies it structurally, so the public
 * observatory never issues ad-hoc `fetch` calls from components.
 */
export interface ObservatoryRequestOptions {
  signal?: AbortSignal;
  skipAuth?: boolean;
  retryOnUnauthorized?: boolean;
}

export interface ObservatoryApiClient {
  get<T>(path: string, options?: ObservatoryRequestOptions): Promise<T>;
}

export type { ObservatoryFilters, ObservatoryResponse };

/**
 * Public observatory client (FR04/FR05).
 *
 * The endpoint needs no session: `skipAuth` keeps anonymous calls free of
 * the access token and of the refresh-and-retry cycle. Invalid filters are
 * rejected locally (pt-BR message from `validateObservatoryFilters`) before
 * any request is made.
 */
export class ObservatoryService {
  private readonly client: ObservatoryApiClient;

  constructor(client: ObservatoryApiClient) {
    this.client = client;
  }

  async getCells(
    filters: ObservatoryFilters = {},
    signal?: AbortSignal,
  ): Promise<ObservatoryResponse> {
    const validationError = validateObservatoryFilters(filters);
    if (validationError !== null) {
      throw new Error(validationError);
    }

    const query = buildObservatoryQuery(filters);
    const path = query ? `/observatory/h3?${query}` : '/observatory/h3';

    return this.client.get<ObservatoryResponse>(path, {
      signal,
      skipAuth: true,
      retryOnUnauthorized: false,
    });
  }
}
