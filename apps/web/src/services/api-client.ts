export interface ApiErrorBody {
  statusCode?: number;
  message?: string | string[];
  error?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Dados inválidos. Revise os campos e tente novamente.',
  401: 'Sessão expirada. Entre novamente.',
  403: 'Você não tem permissão para esta ação.',
  404: 'Registro não encontrado.',
  409: 'Conflito ao salvar. Verifique os dados.',
  422: 'Dados inválidos. Revise os campos e tente novamente.',
  500: 'Erro no servidor. Tente novamente em instantes.',
  502: 'Serviço indisponível. Tente novamente em instantes.',
  503: 'Serviço indisponível. Tente novamente em instantes.',
};

/** NestJS built-in exceptions ship English labels; keep the UI in pt-BR. */
const KNOWN_MESSAGES: Record<string, string> = {
  Unauthorized: 'Sessão expirada. Entre novamente.',
  Forbidden: 'Você não tem permissão para esta ação.',
  'Not Found': 'Registro não encontrado.',
  Conflict: 'Conflito ao salvar. Verifique os dados.',
  'Bad Request': 'Dados inválidos. Revise os campos e tente novamente.',
  'Internal Server Error': 'Erro no servidor. Tente novamente em instantes.',
};

const NETWORK_MESSAGE =
  'Não foi possível conectar ao servidor. Verifique sua conexão.';

const ALLOWED_METHODS: readonly string[] = [
  'GET',
  'POST',
  'PATCH',
  'PUT',
  'DELETE',
];
const BODYLESS_METHODS = new Set<string>(['GET', 'DELETE']);

/**
 * Guards runtime misuse the type system cannot catch (JS callers, casts):
 * an unsupported verb or a body on GET/DELETE must fail before any network
 * call, so credentials or payloads never reach the wire by accident.
 */
function assertValidRequest(
  method: ApiRequestOptions['method'],
  body: unknown,
): void {
  const resolved = method ?? 'GET';

  if (!ALLOWED_METHODS.includes(resolved)) {
    throw new TypeError(`Unsupported HTTP method: ${resolved}.`);
  }

  if (BODYLESS_METHODS.has(resolved) && body !== undefined) {
    throw new TypeError(`${resolved} requests must not send a body.`);
  }
}

export function normalizeApiMessage(
  message: string | string[] | undefined,
  status?: number,
): string {
  const parts = Array.isArray(message) ? message : [message];
  const text = parts
    .filter((part): part is string => typeof part === 'string')
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => KNOWN_MESSAGES[part] ?? part)
    .join(' ');

  if (text.length > 0) return text;

  if (status !== undefined) {
    return FALLBACK_MESSAGES[status] ?? `Erro inesperado (${status}).`;
  }

  return 'Erro inesperado. Tente novamente.';
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Overrides the in-memory access token for this call only. */
  token?: string | null;
  signal?: AbortSignal;
  /** Auth endpoints must never trigger the refresh-and-retry cycle. */
  skipAuth?: boolean;
  retryOnUnauthorized?: boolean;
}

export interface ApiClientOptions {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  onUnauthorized?: () => void;
  /**
   * Abort requests that take longer than this. Without a bound, a hanging
   * connection (slow LAN, black-holed host, stuck dev server) leaves every
   * caller pending forever — session restore stuck on "loading" (no
   * "Entrar" button) and the observatory map loading indefinitely.
   */
  requestTimeoutMs?: number;
}

export const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;

type TokenListener = (token: string | null) => void;

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return typeof value === 'object' && value !== null;
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

export class ApiClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly onUnauthorized: (() => void) | undefined;
  private readonly requestTimeoutMs: number;
  private readonly tokenListeners = new Set<TokenListener>();
  private accessToken: string | null = null;
  private refreshInFlight: Promise<string | null> | null = null;

  constructor(options: ApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.onUnauthorized = options.onUnauthorized;
    this.requestTimeoutMs =
      options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  setAccessToken(token: string | null): void {
    if (this.accessToken === token) return;
    this.accessToken = token;
    for (const listener of this.tokenListeners) {
      listener(token);
    }
  }

  subscribeToAccessToken(listener: TokenListener): () => void {
    this.tokenListeners.add(listener);
    return () => {
      this.tokenListeners.delete(listener);
    };
  }

  async request<T>(
    path: string,
    options: ApiRequestOptions = {},
  ): Promise<T> {
    return this.send<T>(path, options, true);
  }

  get<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  post<T>(
    path: string,
    body?: unknown,
    options: ApiRequestOptions = {},
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: 'POST', body });
  }

  patch<T>(
    path: string,
    body?: unknown,
    options: ApiRequestOptions = {},
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: 'PATCH', body });
  }

  private async send<T>(
    path: string,
    options: ApiRequestOptions,
    allowRetry: boolean,
  ): Promise<T> {
    const response = await this.perform(path, options);

    if (response.status === 401 && options.skipAuth !== true) {
      const canRetry =
        allowRetry && options.retryOnUnauthorized !== false;

      if (canRetry) {
        const token = await this.refreshAccessToken();
        if (token !== null) {
          return this.send<T>(path, { ...options, token }, false);
        }
      }

      this.handleUnauthorized();
    }

    return this.parse<T>(response);
  }

  private async perform(
    path: string,
    options: ApiRequestOptions,
  ): Promise<Response> {
    assertValidRequest(options.method, options.body);

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const token =
      options.token !== undefined ? options.token : this.accessToken;
    if (token !== null && options.skipAuth !== true) {
      headers.Authorization = `Bearer ${token}`;
    }

    const callerSignal = options.signal;
    if (callerSignal?.aborted) {
      throw callerSignal.reason ??
        new DOMException('Aborted', 'AbortError');
    }

    // Bound every request with our own controller: caller aborts are
    // forwarded, and the timeout aborts only this request. A timeout is a
    // network failure (status 0), while a caller abort stays an AbortError
    // so callers can keep ignoring their own cancellations.
    const controller = new AbortController();
    let timedOut = false;
    const onCallerAbort = () => {
      controller.abort(callerSignal?.reason);
    };
    callerSignal?.addEventListener('abort', onCallerAbort, { once: true });
    const timeoutTimer =
      Number.isFinite(this.requestTimeoutMs) && this.requestTimeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, this.requestTimeoutMs)
        : undefined;

    try {
      return await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: options.method ?? 'GET',
        headers,
        credentials: 'include',
        body:
          options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
      });
    } catch (error) {
      if (timedOut) {
        throw new ApiError(0, NETWORK_MESSAGE, error);
      }
      if (isAbortError(error)) throw error;
      throw new ApiError(0, NETWORK_MESSAGE, error);
    } finally {
      if (timeoutTimer !== undefined) {
        clearTimeout(timeoutTimer);
      }
      callerSignal?.removeEventListener('abort', onCallerAbort);
    }
  }

  private async parse<T>(response: Response): Promise<T> {
    const data: unknown =
      response.status === 204
        ? undefined
        : await response.json().catch(() => undefined);

    if (!response.ok) {
      const body = isApiErrorBody(data) ? data : undefined;
      throw new ApiError(
        response.status,
        normalizeApiMessage(body?.message, response.status),
        body,
      );
    }

    return data as T;
  }

  private refreshAccessToken(): Promise<string | null> {
    if (this.refreshInFlight !== null) {
      return this.refreshInFlight;
    }

    const refresh = this.perform('/auth/refresh', {
      method: 'POST',
      skipAuth: true,
    })
      .then((response) => this.parse<{ accessToken: string }>(response))
      .then((body) => {
        this.setAccessToken(body.accessToken);
        return body.accessToken;
      })
      .catch(() => {
        this.setAccessToken(null);
        return null;
      })
      .finally(() => {
        this.refreshInFlight = null;
      });

    this.refreshInFlight = refresh;
    return refresh;
  }

  private handleUnauthorized(): void {
    this.setAccessToken(null);
    this.onUnauthorized?.();
  }
}
