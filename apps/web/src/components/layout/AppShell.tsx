'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useSession } from '@/lib/auth/session';
import { BottomNav } from './BottomNav';
import { TopBar } from './TopBar';

export interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { status } = useSession();
  const pathname = usePathname();
  const showNav = status === 'authenticated' && pathname !== '/login';

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      <TopBar />
      <main
        className={cn(
          'mx-auto w-full max-w-3xl flex-1 px-4 pt-4',
          showNav ? 'pb-28' : 'pb-10',
        )}
      >
        {children}
      </main>
      {showNav ? <BottomNav /> : null}
    </div>
  );
}
