import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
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
