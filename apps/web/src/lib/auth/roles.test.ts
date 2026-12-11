import { describe, expect, it } from 'vitest';
import {
  canAccessRoute,
  defaultRouteFor,
  resolveAccessRedirect,
} from './roles';

describe('role helpers', () => {
  it('lets an admin into the audit queue', () => {
    expect(canAccessRoute('/audit', 'ADMIN')).toBe(true);
    expect(canAccessRoute('/audit/abc', 'ADMIN')).toBe(true);
    expect(resolveAccessRedirect('/audit', 'ADMIN')).toBeNull();
  });

  it('sends a field agent away from the audit queue', () => {
    expect(canAccessRoute('/audit', 'FIELD_AGENT')).toBe(false);
    expect(resolveAccessRedirect('/audit', 'FIELD_AGENT')).toBe('/capture');
  });

  it('sends anonymous users to the login screen on protected routes', () => {
    expect(resolveAccessRedirect('/capture', null)).toBe('/login');
    expect(resolveAccessRedirect('/farmers/new', null)).toBe('/login');
  });

  it('lets field agents use capture and farmer routes', () => {
    expect(resolveAccessRedirect('/capture', 'FIELD_AGENT')).toBeNull();
    expect(resolveAccessRedirect('/farmers', 'FIELD_AGENT')).toBeNull();
  });

  it('redirects signed-in users away from the login screen', () => {
    expect(resolveAccessRedirect('/login', 'ADMIN')).toBe('/audit');
    expect(resolveAccessRedirect('/login', 'FIELD_AGENT')).toBe('/capture');
  });

  it('keeps the public observatory open to everyone', () => {
    expect(resolveAccessRedirect('/', null)).toBeNull();
    expect(resolveAccessRedirect('/', 'FIELD_AGENT')).toBeNull();
  });

  it('maps each role to its landing route', () => {
    expect(defaultRouteFor('ADMIN')).toBe('/audit');
    expect(defaultRouteFor('FIELD_AGENT')).toBe('/capture');
    expect(defaultRouteFor(null)).toBe('/login');
  });
});
