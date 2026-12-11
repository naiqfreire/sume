import { isCorsOriginAllowed } from './cors-origin.js';

const CONFIGURED = 'http://localhost:3001';

describe('isCorsOriginAllowed', () => {
  it('allows requests without an Origin header (non-browser clients)', () => {
    expect(isCorsOriginAllowed(undefined, CONFIGURED, false)).toBe(true);
    expect(isCorsOriginAllowed(undefined, CONFIGURED, true)).toBe(true);
  });

  it('always allows the configured origin', () => {
    expect(isCorsOriginAllowed(CONFIGURED, CONFIGURED, false)).toBe(true);
    expect(isCorsOriginAllowed(CONFIGURED, CONFIGURED, true)).toBe(true);
    expect(
      isCorsOriginAllowed(
        'https://sume.example.com',
        'https://sume.example.com',
        true,
      ),
    ).toBe(true);
  });

  it('allows loopback and private-LAN origins in development', () => {
    expect(isCorsOriginAllowed('http://127.0.0.1:3001', CONFIGURED, false)).toBe(
      true,
    );
    expect(
      isCorsOriginAllowed('http://192.168.1.10:3001', CONFIGURED, false),
    ).toBe(true);
    expect(isCorsOriginAllowed('http://10.0.0.8:3001', CONFIGURED, false)).toBe(
      true,
    );
    expect(
      isCorsOriginAllowed('http://172.20.0.5:3001', CONFIGURED, false),
    ).toBe(true);
    expect(
      isCorsOriginAllowed('http://dev-machine.local:3001', CONFIGURED, false),
    ).toBe(true);
  });

  it('rejects public origins in development', () => {
    expect(
      isCorsOriginAllowed('https://evil.example.com', CONFIGURED, false),
    ).toBe(false);
    expect(isCorsOriginAllowed('http://8.8.8.8:3001', CONFIGURED, false)).toBe(
      false,
    );
    expect(
      isCorsOriginAllowed('http://172.32.0.5:3001', CONFIGURED, false),
    ).toBe(false);
  });

  it('rejects LAN origins in production', () => {
    expect(
      isCorsOriginAllowed('http://192.168.1.10:3001', CONFIGURED, true),
    ).toBe(false);
    expect(
      isCorsOriginAllowed('http://127.0.0.1:3001', CONFIGURED, true),
    ).toBe(false);
  });

  it('rejects malformed origins and non-http(s) schemes', () => {
    expect(isCorsOriginAllowed('not a url', CONFIGURED, false)).toBe(false);
    expect(
      isCorsOriginAllowed('ftp://192.168.1.10:3001', CONFIGURED, false),
    ).toBe(false);
  });
});
