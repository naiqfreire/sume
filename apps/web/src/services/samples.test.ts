import { describe, expect, it, vi } from 'vitest';
import { ApiClient, ApiError } from './api-client';
import {
  SAMPLES_PAGE_LIMIT,
  SamplesService,
  type RawAuditSample,
} from './samples';

const BASE_URL = 'http://api.test/api/v1';

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function createFetch(...responses: Response[]) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const response of responses) {
    fetchMock.mockResolvedValueOnce(response);
  }
  return fetchMock;
}

function makeClient(fetchMock: typeof fetch): ApiClient {
  const client = new ApiClient({ baseUrl: BASE_URL, fetchImpl: fetchMock });
  client.setAccessToken('token');
  return client;
}

function rawSample(overrides: Partial<RawAuditSample> = {}): RawAuditSample {
  return {
    id: 'sample-1',
    clientSampleId: 'c1b1f9cb-0000-4000-8000-000000000001',
    ph: 5.4,
    aluminum: 1.2,
    calcium: 3.1,
    magnesium: 0.9,
    potassium: 0.4,
    phosphorus: 12.5,
    latitude: -6.0674,
    longitude: -49.9021,
    h3Index: '87a8c1a0dffffff',
    status: 'PENDING_VALIDATION',
    collectedAt: '2026-12-10T17:30:00.000Z',
    reviewedAt: null,
    reviewerNote: null,
    createdAt: '2026-12-10T18:00:00.000Z',
    updatedAt: '2026-12-10T18:00:00.000Z',
    ...overrides,
  };
}

describe('SamplesService.listByStatus', () => {
  it('queries the requested status and keeps coordinates for the admin audit view', async () => {
    const fetchMock = createFetch(
      jsonResponse([rawSample(), rawSample({ id: 'sample-2' })]),
    );
    const service = new SamplesService(makeClient(fetchMock));

    const samples = await service.listByStatus('PENDING_VALIDATION');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `${BASE_URL}/samples?status=PENDING_VALIDATION`,
    );
    expect(samples).toHaveLength(2);
    expect(samples[0]).toHaveProperty('latitude', -6.0674);
    expect(samples[0]).toHaveProperty('longitude', -49.9021);
    expect(samples[0]).toMatchObject({
      id: 'sample-1',
      status: 'PENDING_VALIDATION',
      h3Index: '87a8c1a0dffffff',
    });
  });

  it('caps the queue at the API page size', async () => {
    const many = Array.from({ length: 150 }, (_, index) =>
      rawSample({ id: `sample-${index}` }),
    );
    const fetchMock = createFetch(jsonResponse(many));
    const service = new SamplesService(makeClient(fetchMock));

    const samples = await service.listByStatus('APPROVED');

    expect(samples).toHaveLength(SAMPLES_PAGE_LIMIT);
    expect(SAMPLES_PAGE_LIMIT).toBe(100);
  });

  it('tolerates a non-array payload', async () => {
    const fetchMock = createFetch(jsonResponse({ message: 'unexpected' }));
    const service = new SamplesService(makeClient(fetchMock));

    await expect(service.listByStatus('REJECTED')).resolves.toEqual([]);
  });
});

describe('SamplesService.getById', () => {
  it('looks the sample up across every status so deep links work', async () => {
    const target = rawSample({ id: 'sample-42', status: 'APPROVED' });
    const fetchMock = createFetch(
      jsonResponse([rawSample()]),
      jsonResponse([target]),
      jsonResponse([]),
    );
    const service = new SamplesService(makeClient(fetchMock));

    const sample = await service.getById('sample-42');

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const urls = fetchMock.mock.calls.map((call) => call[0]);
    expect(urls).toContain(`${BASE_URL}/samples?status=PENDING_VALIDATION`);
    expect(urls).toContain(`${BASE_URL}/samples?status=APPROVED`);
    expect(urls).toContain(`${BASE_URL}/samples?status=REJECTED`);
    expect(sample).toMatchObject({ id: 'sample-42', status: 'APPROVED' });
  });

  it('returns null when the sample is outside the page window', async () => {
    const fetchMock = createFetch(
      jsonResponse([rawSample()]),
      jsonResponse([]),
      jsonResponse([]),
    );
    const service = new SamplesService(makeClient(fetchMock));

    await expect(service.getById('missing')).resolves.toBeNull();
  });
});

describe('SamplesService.audit', () => {
  it('sends the API decision and a trimmed note', async () => {
    const fetchMock = createFetch(
      jsonResponse(rawSample({ status: 'REJECTED', reviewerNote: 'fora da faixa' })),
    );
    const service = new SamplesService(makeClient(fetchMock));

    const updated = await service.audit('sample-1', 'REJECTED', '  fora da faixa  ');

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(`${BASE_URL}/samples/sample-1/audit`);
    expect(init?.method).toBe('PATCH');
    expect(JSON.parse(String(init?.body))).toEqual({
      decision: 'REJECTED',
      note: 'fora da faixa',
    });
    expect(updated.status).toBe('REJECTED');
  });

  it('omits the note when it is blank', async () => {
    const fetchMock = createFetch(jsonResponse(rawSample({ status: 'APPROVED' })));
    const service = new SamplesService(makeClient(fetchMock));

    await service.audit('sample-1', 'APPROVED', '   ');

    const init = fetchMock.mock.calls[0]?.[1];
    expect(JSON.parse(String(init?.body))).toEqual({ decision: 'APPROVED' });
  });

  it('surfaces the 409 conflict when the sample was already reviewed', async () => {
    const fetchMock = createFetch(
      jsonResponse({ statusCode: 409, message: 'Soil sample already reviewed' }, 409),
    );
    const service = new SamplesService(makeClient(fetchMock));

    const error = await service.audit('sample-1', 'APPROVED').catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
