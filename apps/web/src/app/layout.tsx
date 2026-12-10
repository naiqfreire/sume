import type { Metadata, Viewport } from 'next';
import { AppShell } from '@/components/layout/AppShell';
import { ServiceWorkerRegistrar } from '@/components/pwa/ServiceWorkerRegistrar';
import { SessionProvider } from '@/lib/auth/session';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Sumé — Observatório de Solos',
    template: '%s · Sumé',
  },
  description:
    'Governança de dados de solo e observatório territorial anonimizado da região de Carajás (PA).',
  applicationName: 'Sumé',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'Sumé',
    statusBarStyle: 'default',
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#2F6B4F',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>
        <SessionProvider>
          <AppShell>{children}</AppShell>
        </SessionProvider>
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
