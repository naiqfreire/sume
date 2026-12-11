import type { AuthUser, RefreshResult } from '@/services/auth';

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous';

export interface SessionSnapshot {
  status: SessionStatus;
  user: AuthUser | null;
  accessToken: string | null;
}

export interface SessionBootDeps {
  refresh: () => Promise<RefreshResult>;
  me: (accessToken?: string) => Promise<AuthUser>;
}

export const ANONYMOUS_SESSION: SessionSnapshot = {
  status: 'anonymous',
  user: null,
  accessToken: null,
};

/**
 * Boot sequence: the refresh cookie is the only persisted credential, so a
 * successful refresh followed by `/auth/me` restores the session; anything
 * else falls back to the public experience.
 */
export async function restoreSession(
  deps: SessionBootDeps,
): Promise<SessionSnapshot> {
  try {
    const { accessToken } = await deps.refresh();
    const user = await deps.me(accessToken);
    return { status: 'authenticated', user, accessToken };
  } catch {
    return { ...ANONYMOUS_SESSION };
  }
}
