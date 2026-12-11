import { networkInterfaces } from 'node:os';
import type { NextConfig } from 'next';
import { allowedDevOriginsFor } from './src/lib/dev-origins';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Allow LAN devices (phone/other PC opening the "Network" URL) to load
  // dev-only resources; Next returns 403 for cross-origin dev requests by
  // default. Ignored in production builds.
  allowedDevOrigins: allowedDevOriginsFor(networkInterfaces()),
  async redirects() {
    // Permanent redirects from the previous Portuguese route slugs.
    // Order matters: specific segments must precede param catch-alls.
    return [
      { source: '/captura/fila', destination: '/capture/queue', permanent: true },
      { source: '/captura', destination: '/capture', permanent: true },
      { source: '/captura/:path*', destination: '/capture/:path*', permanent: true },
      { source: '/produtores/novo', destination: '/farmers/new', permanent: true },
      { source: '/produtores', destination: '/farmers', permanent: true },
      { source: '/produtores/:id', destination: '/farmers/:id', permanent: true },
      { source: '/auditoria', destination: '/audit', permanent: true },
      { source: '/auditoria/:path*', destination: '/audit/:path*', permanent: true },
    ];
  },
};

export default nextConfig;
