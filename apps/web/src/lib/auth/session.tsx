'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { Spinner } from '@/components/ui/Spinner';
import {
  SESSION_EXPIRED_EVENT,
  apiClient,
  authService,
  type AuthUser,
  type LoginInput,
} from '@/services/auth';
import { defaultRouteFor, type Role } from './roles';
import {
  ANONYMOUS_SESSION,
  restoreSession,
  type SessionSnapshot,
} from './session-boot';

export interface SessionValue extends SessionSnapshot {
  login: (input: LoginInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<string | null>;
}

const SessionContext = createContext<SessionValue | null>(null);

const INITIAL_SNAPSHOT: SessionSnapshot = {
  status: 'loading',
  user: null,
  accessToken: null,
};

export function SessionProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<SessionSnapshot>(INITIAL_SNAPSHOT);

  useEffect(() => {
    let active = true;

    void restoreSession(authService).then((restored) => {
      if (!active) return;
      apiClient.setAccessToken(restored.accessToken);
      setSnapshot(restored);
    });

    const handleExpired = () => {
      setSnapshot({ ...ANONYMOUS_SESSION });
    };

    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired);

    return () => {
      active = false;
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired);
    };
  }, []);

  useEffect(() => {
    return apiClient.subscribeToAccessToken((token) => {
      setSnapshot((current) =>
        current.accessToken === token ? current : { ...current, accessToken: token },
      );
    });
  }, []);

  const login = useCallback(async (input: LoginInput): Promise<AuthUser> => {
    const result = await authService.login(input);
    apiClient.setAccessToken(result.accessToken);
    setSnapshot({
      status: 'authenticated',
      user: result.user,
      accessToken: result.accessToken,
    });
    return result.user;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await authService.logout();
    } catch {
      // Local logout must succeed even when the API is unreachable.
    } finally {
      apiClient.setAccessToken(null);
      setSnapshot({ ...ANONYMOUS_SESSION });
    }
  }, []);

  const refresh = useCallback(async (): Promise<string | null> => {
    try {
      const { accessToken } = await authService.refresh();
      apiClient.setAccessToken(accessToken);
      setSnapshot((current) => ({ ...current, accessToken }));
      return accessToken;
    } catch {
      apiClient.setAccessToken(null);
      setSnapshot({ ...ANONYMOUS_SESSION });
      return null;
    }
  }, []);

  const value = useMemo<SessionValue>(
    () => ({ ...snapshot, login, logout, refresh }),
    [snapshot, login, logout, refresh],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionValue {
  const context = useContext(SessionContext);
  if (context === null) {
    throw new Error('useSession precisa estar dentro de <SessionProvider>.');
  }
  return context;
}

export interface RequireRoleProps {
  roles: readonly Role[];
  children: ReactNode;
}

/** UX-only route guard; the API still enforces every protected endpoint. */
export function RequireRole({ roles, children }: RequireRoleProps) {
  const { status, user } = useSession();
  const router = useRouter();
  const rolesKey = roles.join('|');

  useEffect(() => {
    if (status === 'loading') return;

    if (status === 'anonymous' || user === null) {
      router.replace('/login');
      return;
    }

    if (!rolesKey.split('|').includes(user.role)) {
      router.replace(defaultRouteFor(user.role));
    }
  }, [status, user, rolesKey, router]);

  const allowed =
    status === 'authenticated' &&
    user !== null &&
    rolesKey.split('|').includes(user.role);

  if (!allowed) {
    return <Spinner label="Verificando acesso…" fullScreen />;
  }

  return <>{children}</>;
}
