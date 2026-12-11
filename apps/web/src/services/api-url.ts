const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1']);

function isLocalHostname(hostname: string): boolean {
  return LOCAL_HOSTNAMES.has(hostname.toLowerCase());
}

/**
 * Resolve the API base URL for the current page host.
 *
 * `NEXT_PUBLIC_API_URL` is baked at build time and defaults to
 * `http://localhost:3000/api/v1`. When the dev page is opened through the
 * LAN "Network" URL (e.g. `http://192.168.1.10:3001` on a phone), every API
 * call would otherwise go to the *phone's* localhost, hang, and leave the
 * session/map loading forever. In that case only, swap the configured
 * loopback host for the page host — port and path stay untouched, and an
 * explicitly configured non-local URL is never rewritten.
 */
export function resolveApiBaseUrl(
  configuredUrl: string,
  currentHostname: string | undefined,
): string {
  if (!currentHostname || isLocalHostname(currentHostname)) {
    return configuredUrl;
  }

  let url: URL;
  try {
    url = new URL(configuredUrl);
  } catch {
    return configuredUrl;
  }

  if (!isLocalHostname(url.hostname)) {
    return configuredUrl;
  }

  url.hostname = currentHostname;
  return url.toString().replace(/\/+$/, '');
}
