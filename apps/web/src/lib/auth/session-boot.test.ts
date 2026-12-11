import { describe, expect, it, vi } from 'vitest';
import { restoreSession } from './session-boot';

const USER = {
  id: 'user-1',
  email: 'admin@sume.local',
  role: 'ADMIN' as const,
};

describe('restoreSession', () => {
  it('loads the user when the refresh cookie is valid', async () => {
    const refresh = vi.fn().mockResolvedValue({ accessToken: 'token-novo' });
    const me = vi.fn().mockResolvedValue(USER);

    await expect(restoreSession({ refresh, me })).resolves.toEqual({
      status: 'authenticated',
      user: USER,
      accessToken: 'token-novo',
    });
    expect(me).toHaveBeenCalledWith('token-novo');
  });

  it('stays anonymous when the refresh fails', async () => {
    const refresh = vi.fn().mockRejectedValue(new Error('401'));
    const me = vi.fn();

    await expect(restoreSession({ refresh, me })).resolves.toEqual({
      status: 'anonymous',
      user: null,
      accessToken: null,
    });
    expect(me).not.toHaveBeenCalled();
  });

  it('stays anonymous when /auth/me fails after a refresh', async () => {
    const refresh = vi.fn().mockResolvedValue({ accessToken: 'token' });
    const me = vi.fn().mockRejectedValue(new Error('401'));

    await expect(restoreSession({ refresh, me })).resolves.toEqual({
      status: 'anonymous',
      user: null,
      accessToken: null,
    });
  });
});
