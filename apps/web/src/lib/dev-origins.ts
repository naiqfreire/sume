/**
 * Structural subset of `node:os` network interface entries. Keeping the
 * helper data-in/data-out makes it testable without touching real sockets.
 */
export interface NetworkInterfaceLike {
  address: string;
  family: string;
  internal: boolean;
}

/**
 * Hostnames (bare IPs, no scheme/port) that may talk to the Next.js dev
 * server: every non-loopback IPv4 address of this machine. Next blocks
 * cross-origin dev resources (fetch/HMR/dynamic chunks) from any other
 * host by default, so opening the "Network" URL printed by `next dev`
 * from a phone or another LAN device fails with 403s unless the LAN
 * address is listed in `allowedDevOrigins`. Dev-only concern; production
 * builds ignore the setting.
 */
export function allowedDevOriginsFor(
  interfaces: Record<string, readonly NetworkInterfaceLike[] | undefined>,
): string[] {
  const origins = new Set<string>();

  for (const entries of Object.values(interfaces)) {
    for (const entry of entries ?? []) {
      if (!entry.internal && entry.family === 'IPv4') {
        origins.add(entry.address);
      }
    }
  }

  return [...origins].sort();
}
