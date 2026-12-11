import { describe, expect, it } from 'vitest';
import { resolveApiBaseUrl } from './api-url';

const LOCAL_API = 'http://localhost:3000/api/v1';

describe('resolveApiBaseUrl', () => {
  it('rewrites a loopback API host to the LAN page host', () => {
    expect(resolveApiBaseUrl(LOCAL_API, '192.168.1.10')).toBe(
      'http://192.168.1.10:3000/api/v1',
    );
  });

  it('rewrites 127.0.0.1 API hosts as well', () => {
    expect(resolveApiBaseUrl('http://127.0.0.1:3000/api/v1', '10.0.0.8')).toBe(
      'http://10.0.0.8:3000/api/v1',
    );
  });

  it('keeps the configured URL when the page is on localhost', () => {
    expect(resolveApiBaseUrl(LOCAL_API, 'localhost')).toBe(LOCAL_API);
    expect(resolveApiBaseUrl(LOCAL_API, '127.0.0.1')).toBe(LOCAL_API);
  });

  it('keeps the configured URL without a page hostname (SSR)', () => {
    expect(resolveApiBaseUrl(LOCAL_API, undefined)).toBe(LOCAL_API);
    expect(resolveApiBaseUrl(LOCAL_API, '')).toBe(LOCAL_API);
  });

  it('never rewrites an explicitly configured non-local API URL', () => {
    expect(
      resolveApiBaseUrl('https://api.example.com/api/v1', '192.168.1.10'),
    ).toBe('https://api.example.com/api/v1');
    expect(
      resolveApiBaseUrl('http://192.168.1.20:3000/api/v1', '192.168.1.10'),
    ).toBe('http://192.168.1.20:3000/api/v1');
  });

  it('returns an unparseable configured URL unchanged', () => {
    expect(resolveApiBaseUrl('not-a-url', '192.168.1.10')).toBe('not-a-url');
  });
});
