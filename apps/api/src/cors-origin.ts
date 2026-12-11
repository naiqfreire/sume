const LOOPBACK_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1']);

/** RFC1918 private IPv4 ranges (10/8, 172.16/12, 192.168/16). */
function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split('.');
  if (parts.length !== 4 || parts.some((part) => !/^\d+$/.test(part))) {
    return false;
  }

  const [first, second] = parts.map(Number);
  return (
    first === 10 ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168)
  );
}

function isLocalHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return (
    LOOPBACK_HOSTNAMES.has(normalized) ||
    normalized.endsWith('.local') ||
    isPrivateIpv4(normalized)
  );
}

/**
 * CORS gate for credentialed browser requests.
 *
 * The configured `WEB_ORIGIN` is always allowed. Outside production,
 * loopback and private-LAN origins are allowed too, so opening the web dev
 * server through its "Network" URL (phone/other LAN device) is not blocked
 * by CORS — mirroring Next's `allowedDevOrigins`, and dev-only for the same
 * reason. Production never widens beyond `WEB_ORIGIN`. Requests without an
 * `Origin` header are not browser CORS requests and pass through.
 */
export function isCorsOriginAllowed(
  origin: string | undefined,
  configuredOrigin: string,
  isProduction: boolean,
): boolean {
  if (!origin) {
    return true;
  }
  if (origin === configuredOrigin) {
    return true;
  }
  if (isProduction) {
    return false;
  }

  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return false;
  }

  return isLocalHostname(url.hostname);
}
