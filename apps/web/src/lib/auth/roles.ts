export const ROLES = ['ADMIN', 'FIELD_AGENT'] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrador',
  FIELD_AGENT: 'Agente de campo',
};

const ADMIN_PREFIXES = ['/auditoria'] as const;
const AUTHENTICATED_PREFIXES = ['/captura', '/produtores'] as const;

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

export function defaultRouteFor(role: Role | null): string {
  if (role === 'ADMIN') return '/auditoria';
  if (role === 'FIELD_AGENT') return '/captura';
  return '/login';
}

function normalizePath(pathname: string): string {
  const withoutQuery = pathname.split(/[?#]/, 1)[0] ?? '/';
  if (withoutQuery.length > 1 && withoutQuery.endsWith('/')) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery === '' ? '/' : withoutQuery;
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isAdminRoute(pathname: string): boolean {
  const path = normalizePath(pathname);
  return ADMIN_PREFIXES.some((prefix) => matchesPrefix(path, prefix));
}

export function isAuthenticatedRoute(pathname: string): boolean {
  const path = normalizePath(pathname);
  return AUTHENTICATED_PREFIXES.some((prefix) => matchesPrefix(path, prefix));
}

/**
 * Client-side guard used for UX only. The API remains the authority and still
 * answers `401`/`403` for every protected request.
 */
export function canAccessRoute(pathname: string, role: Role | null): boolean {
  if (isAdminRoute(pathname)) return role === 'ADMIN';
  if (isAuthenticatedRoute(pathname)) return role !== null;
  return true;
}

/**
 * Returns the destination the user should be sent to, or `null` when the
 * current route is allowed.
 */
export function resolveAccessRedirect(
  pathname: string,
  role: Role | null,
): string | null {
  const path = normalizePath(pathname);

  if (!canAccessRoute(path, role)) {
    return role === null ? '/login' : defaultRouteFor(role);
  }

  if (path === '/login' && role !== null) {
    return defaultRouteFor(role);
  }

  return null;
}
