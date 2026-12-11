'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useSession } from '@/lib/auth/session';
import { ROLE_LABELS } from '@/lib/auth/roles';

export function TopBar() {
  const { status, user, logout } = useSession();
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-20 border-b border-default bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-3 px-4">
        <Link
          href="/"
          className="flex items-center gap-2 text-base font-semibold text-primary"
          aria-label="Sumé — início"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="currentColor"
          >
            <path d="M12 2.5 20 7v10l-8 4.5L4 17V7l8-4.5Zm0 2.3L6 8.2v7.6l6 3.4 6-3.4V8.2l-6-3.4Z" />
          </svg>
          Sumé
        </Link>

        <div className="flex items-center gap-2 text-sm">
          {status === 'authenticated' && user !== null ? (
            <>
              <span className="hidden max-w-48 truncate text-muted sm:inline">
                {user.email}
              </span>
              <Badge tone="info">{ROLE_LABELS[user.role]}</Badge>
              <Button
                variant="ghost"
                onClick={handleLogout}
                loading={signingOut}
                className="min-h-11 px-3"
              >
                Sair
              </Button>
            </>
          ) : null}

          {status === 'anonymous' && pathname !== '/login' ? (
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-card px-3 font-semibold text-primary hover:bg-surface-alt"
            >
              Entrar
            </Link>
          ) : null}
        </div>
      </div>
    </header>
  );
}
