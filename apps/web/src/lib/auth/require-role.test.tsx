import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '@/services/auth';
import { RequireRole, SessionProvider } from './session';

const { replace, authServiceMock } = vi.hoisted(() => ({
  replace: vi.fn(),
  authServiceMock: {
    login: vi.fn(),
    logout: vi.fn(),
    refresh: vi.fn(),
    me: vi.fn(),
  },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push: vi.fn(), prefetch: vi.fn() }),
}));

vi.mock('@/services/auth', () => ({
  SESSION_EXPIRED_EVENT: 'sume:session-expired',
  apiClient: {
    setAccessToken: vi.fn(),
    subscribeToAccessToken: vi.fn(() => () => {}),
  },
  authService: authServiceMock,
}));

const ADMIN: AuthUser = { id: 'user-admin', email: 'admin@sume.test', role: 'ADMIN' };
const FIELD_AGENT: AuthUser = {
  id: 'user-field',
  email: 'agente@sume.test',
  role: 'FIELD_AGENT',
};

function signIn(user: AuthUser) {
  authServiceMock.refresh.mockResolvedValue({ accessToken: 'token' });
  authServiceMock.me.mockResolvedValue(user);
}

beforeEach(() => {
  replace.mockReset();
  authServiceMock.refresh.mockReset();
  authServiceMock.me.mockReset();
});

describe('RequireRole on the audit route', () => {
  it('keeps a field agent out of the audit screens', async () => {
    signIn(FIELD_AGENT);

    render(
      <SessionProvider>
        <RequireRole roles={['ADMIN']}>
          <p>Conteúdo de auditoria</p>
        </RequireRole>
      </SessionProvider>,
    );

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/capture'));
    expect(screen.queryByText('Conteúdo de auditoria')).not.toBeInTheDocument();
  });

  it('sends anonymous visitors to the login screen', async () => {
    authServiceMock.refresh.mockRejectedValue(new Error('sem sessão'));

    render(
      <SessionProvider>
        <RequireRole roles={['ADMIN']}>
          <p>Conteúdo de auditoria</p>
        </RequireRole>
      </SessionProvider>,
    );

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login'));
    expect(screen.queryByText('Conteúdo de auditoria')).not.toBeInTheDocument();
  });

  it('renders the audit screen for an admin', async () => {
    signIn(ADMIN);

    render(
      <SessionProvider>
        <RequireRole roles={['ADMIN']}>
          <p>Conteúdo de auditoria</p>
        </RequireRole>
      </SessionProvider>,
    );

    expect(await screen.findByText('Conteúdo de auditoria')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
