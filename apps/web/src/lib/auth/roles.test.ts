import { describe, expect, it } from 'vitest';
import {
  canAccessRoute,
  defaultRouteFor,
  resolveAccessRedirect,
} from './roles';

describe('role helpers', () => {
  it('lets an admin into the audit queue', () => {
    expect(canAccessRoute('/auditoria', 'ADMIN')).toBe(true);
    expect(canAccessRoute('/auditoria/abc', 'ADMIN')).toBe(true);
    expect(resolveAccessRedirect('/auditoria', 'ADMIN')).toBeNull();
  });

  it('sends a field agent away from the audit queue', () => {
    expect(canAccessRoute('/auditoria', 'FIELD_AGENT')).toBe(false);
    expect(resolveAccessRedirect('/auditoria', 'FIELD_AGENT')).toBe('/captura');
  });

  it('sends anonymous users to the login screen on protected routes', () => {
    expect(resolveAccessRedirect('/captura', null)).toBe('/login');
    expect(resolveAccessRedirect('/produtores/novo', null)).toBe('/login');
  });

  it('lets field agents use capture and farmer routes', () => {
    expect(resolveAccessRedirect('/captura', 'FIELD_AGENT')).toBeNull();
    expect(resolveAccessRedirect('/produtores', 'FIELD_AGENT')).toBeNull();
  });

  it('redirects signed-in users away from the login screen', () => {
    expect(resolveAccessRedirect('/login', 'ADMIN')).toBe('/auditoria');
    expect(resolveAccessRedirect('/login', 'FIELD_AGENT')).toBe('/captura');
  });

  it('keeps the public observatory open to everyone', () => {
    expect(resolveAccessRedirect('/', null)).toBeNull();
    expect(resolveAccessRedirect('/', 'FIELD_AGENT')).toBeNull();
  });

  it('maps each role to its landing route', () => {
    expect(defaultRouteFor('ADMIN')).toBe('/auditoria');
    expect(defaultRouteFor('FIELD_AGENT')).toBe('/captura');
    expect(defaultRouteFor(null)).toBe('/login');
  });
});
