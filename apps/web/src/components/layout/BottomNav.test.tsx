import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '@/services/auth';
import { SessionProvider } from '@/lib/auth/session';
import { BottomNav } from './BottomNav';

const { authServiceMock } = vi.hoisted(() => ({
  authServiceMock: {
    login: vi.fn(),
    logout: vi.fn(),
    refresh: vi.fn(),
    me: vi.fn(),
  },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

vi.mock('@/services/auth', () => ({
  SESSION_EXPIRED_EVENT: 'sume:session-expired',
  apiClient: {
    setAccessToken: vi.fn(),
    subscribeToAccessToken: vi.fn(() => () => {}),
  },
  authService: authServiceMock,
}));

const FIELD_AGENT: AuthUser = {
  id: 'user-field',
  email: 'agente@sume.test',
  role: 'FIELD_AGENT',
};

describe('BottomNav', () => {
  it('labels the farmers section as Produtores', async () => {
    authServiceMock.refresh.mockResolvedValue({ accessToken: 'token' });
    authServiceMock.me.mockResolvedValue(FIELD_AGENT);

    render(
      <SessionProvider>
        <BottomNav />
      </SessionProvider>,
    );

    const link = await screen.findByRole('link', { name: /produtores/i });
    expect(link).toHaveAttribute('href', '/farmers');
    expect(screen.queryByRole('link', { name: /fazendeiros/i })).toBeNull();
  });
});
