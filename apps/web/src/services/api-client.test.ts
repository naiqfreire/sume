import { describe, expect, it, vi } from 'vitest';
import { ApiClient, ApiError, normalizeApiMessage } from './api-client';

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

const BASE_URL = 'http://api.test/api/v1';

describe('normalizeApiMessage', () => {
  it('joins NestJS validation arrays into one readable pt-BR string', () => {
    expect(
      normalizeApiMessage(['Informe o e-mail.', 'Informe a senha.'], 400),
    ).toBe('Informe o e-mail. Informe a senha.');
  });

  it('translates built-in NestJS exception labels to pt-BR', () => {
    expect(normalizeApiMessage('Unauthorized', 401)).toBe(
      'Sessão expirada. Entre novamente.',
    );
  });

  it('falls back to a status message when the body has no message', () => {
    expect(normalizeApiMessage(undefined, 409)).toBe(
      'Conflito ao salvar. Verifique os dados.',
    );
  });
});

describe('ApiClient', () => {
  it('refreshes once and retries once after a 401', async () => {
    const fetchMock = createFetch(
      jsonResponse({ message: 'Unauthorized' }, 401),
      jsonResponse({ accessToken: 'novo-token' }, 200),
      jsonResponse({ ok: true }, 200),
    );
    const onUnauthorized = vi.fn();
    const client = new ApiClient({
      baseUrl: BASE_URL,
      fetchImpl: fetchMock,
      onUnauthorized,
    });
    client.setAccessToken('token-antigo');

    const result = await client.request<{ ok: boolean }>('/farmers');

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/farmers`);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${BASE_URL}/auth/refresh`);

    const retryInit = fetchMock.mock.calls[2]?.[1];
    expect(retryInit?.headers).toMatchObject({
      Authorization: 'Bearer novo-token',
    });
    expect(client.getAccessToken()).toBe('novo-token');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('logs out after a second 401 without looping', async () => {
    const fetchMock = createFetch(
      jsonResponse({ message: 'Unauthorized' }, 401),
      jsonResponse({ accessToken: 'novo-token' }, 200),
      jsonResponse({ message: 'Unauthorized' }, 401),
    );
    const onUnauthorized = vi.fn();
    const client = new ApiClient({
      baseUrl: BASE_URL,
      fetchImpl: fetchMock,
      onUnauthorized,
    });
    client.setAccessToken('token-antigo');

    await expect(client.request('/farmers')).rejects.toMatchObject({
      status: 401,
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(client.getAccessToken()).toBeNull();
  });

  it('logs out when the refresh itself fails', async () => {
    const fetchMock = createFetch(
      jsonResponse({ message: 'Unauthorized' }, 401),
      jsonResponse({ message: 'Unauthorized' }, 401),
    );
    const onUnauthorized = vi.fn();
    const client = new ApiClient({
      baseUrl: BASE_URL,
      fetchImpl: fetchMock,
      onUnauthorized,
    });
    client.setAccessToken('token-antigo');

    await expect(client.request('/farmers')).rejects.toBeInstanceOf(ApiError);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(client.getAccessToken()).toBeNull();
  });

  it('never refreshes auth endpoints', async () => {
    const fetchMock = createFetch(
      jsonResponse({ message: 'Unauthorized' }, 401),
    );
    const onUnauthorized = vi.fn();
    const client = new ApiClient({
      baseUrl: BASE_URL,
      fetchImpl: fetchMock,
      onUnauthorized,
    });

    await expect(
      client.request('/auth/login', {
        method: 'POST',
        body: { email: 'a@b.c', password: 'x', role: 'ADMIN' },
        skipAuth: true,
        retryOnUnauthorized: false,
      }),
    ).rejects.toBeInstanceOf(ApiError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('keeps the bearer token off auth endpoints', async () => {
    const fetchMock = createFetch(jsonResponse({ accessToken: 'novo' }));
    const client = new ApiClient({ baseUrl: BASE_URL, fetchImpl: fetchMock });
    client.setAccessToken('token-secreto');

    await client.post('/auth/refresh', undefined, { skipAuth: true });

    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.headers).not.toHaveProperty('Authorization');
    expect(init?.credentials).toBe('include');
  });

  it('rejects a body sent with GET instead of leaking it to the server', async () => {
    const fetchMock = createFetch(jsonResponse({ ok: true }));
    const client = new ApiClient({ baseUrl: BASE_URL, fetchImpl: fetchMock });

    await expect(
      client.request('/farmers', { method: 'GET', body: { taxId: '123' } }),
    ).rejects.toThrow(TypeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a body sent with DELETE', async () => {
    const fetchMock = createFetch(jsonResponse({ ok: true }));
    const client = new ApiClient({ baseUrl: BASE_URL, fetchImpl: fetchMock });

    await expect(
      client.request('/farmers/1', { method: 'DELETE', body: { id: '1' } }),
    ).rejects.toThrow(TypeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('times out a hanging request instead of waiting forever', async () => {
    vi.useFakeTimers();
    try {
      const hangingFetch = vi.fn<typeof fetch>(
        (_url, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(new DOMException('Aborted', 'AbortError'));
            });
          }),
      );
      const client = new ApiClient({
        baseUrl: BASE_URL,
        fetchImpl: hangingFetch,
        requestTimeoutMs: 1000,
      });

      const pending = client.get('/observatory/h3');
      const expectation = expect(pending).rejects.toMatchObject({
        status: 0,
      });

      await vi.advanceTimersByTimeAsync(1000);
      await expectation;
    } finally {
      vi.useRealTimers();
    }
  });

  it('still propagates a caller abort as AbortError', async () => {
    const hangingFetch = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );
    const client = new ApiClient({
      baseUrl: BASE_URL,
      fetchImpl: hangingFetch,
      requestTimeoutMs: 60_000,
    });
    const controller = new AbortController();

    const pending = client.get('/observatory/h3', {
      signal: controller.signal,
    });
    controller.abort();

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('rejects an unsupported HTTP method at runtime', async () => {
    const fetchMock = createFetch(jsonResponse({ ok: true }));
    const client = new ApiClient({ baseUrl: BASE_URL, fetchImpl: fetchMock });

    await expect(
      client.request('/farmers', { method: 'TRACE' as 'GET' }),
    ).rejects.toThrow(TypeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
