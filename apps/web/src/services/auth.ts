import type { Role } from '@/lib/auth/roles';
import { ApiClient } from './api-client';
import { resolveApiBaseUrl } from './api-url';

export const SESSION_EXPIRED_EVENT = 'sume:session-expired';

export const API_BASE_URL = resolveApiBaseUrl(
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1',
  typeof window !== 'undefined' ? window.location.hostname : undefined,
);

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

export interface LoginInput {
  email: string;
  password: string;
  role: Role;
}

export interface LoginResult {
  accessToken: string;
  user: AuthUser;
}

export interface RefreshResult {
  accessToken: string;
}

export class AuthService {
  constructor(private readonly client: ApiClient) {}

  login(input: LoginInput): Promise<LoginResult> {
    return this.client.request<LoginResult>('/auth/login', {
      method: 'POST',
      body: input,
      skipAuth: true,
      retryOnUnauthorized: false,
    });
  }

  refresh(): Promise<RefreshResult> {
    return this.client.request<RefreshResult>('/auth/refresh', {
      method: 'POST',
      skipAuth: true,
      retryOnUnauthorized: false,
    });
  }

  logout(): Promise<void> {
    return this.client.request<void>('/auth/logout', { method: 'POST' });
  }

  me(accessToken?: string): Promise<AuthUser> {
    return this.client.request<AuthUser>('/auth/me', { token: accessToken });
  }
}

export const apiClient = new ApiClient({
  baseUrl: API_BASE_URL,
  onUnauthorized: () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
  },
});

export const authService = new AuthService(apiClient);
