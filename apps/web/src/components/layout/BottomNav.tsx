'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useSession } from '@/lib/auth/session';

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  adminOnly?: boolean;
}

const ICON_PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  className: 'h-6 w-6',
} as const;

const NAV_ITEMS: NavItem[] = [
  {
    href: '/',
    label: 'Observatório',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
        <path d="M12 3v18" />
        <path d="m4 7.5 8 4.5 8-4.5" />
      </svg>
    ),
  },
  {
    href: '/captura',
    label: 'Captura',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M12 21s6-4.6 6-10a6 6 0 1 0-12 0c0 5.4 6 10 6 10Z" />
        <circle cx="12" cy="11" r="2.2" />
      </svg>
    ),
  },
  {
    href: '/produtores',
    label: 'Fazendeiros',
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
        <path d="M16 5.5a3 3 0 0 1 0 5.8" />
        <path d="M17.5 20a5.5 5.5 0 0 0-2.2-4.4" />
      </svg>
    ),
  },
  {
    href: '/auditoria',
    label: 'Auditoria',
    adminOnly: true,
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M9 3.5h6l1 2h3v15H5v-15h3l1-2Z" />
        <path d="m9 13 2 2 4-4" />
      </svg>
    ),
  },
];

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function BottomNav() {
  const pathname = usePathname();
  const { user } = useSession();

  const items = NAV_ITEMS.filter(
    (item) => !item.adminOnly || user?.role === 'ADMIN',
  );

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-default bg-surface pb-safe"
    >
      <ul className="mx-auto flex h-14 w-full max-w-3xl items-stretch">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-full min-h-12 flex-col items-center justify-center gap-0.5 text-xs font-medium',
                  active ? 'text-primary' : 'text-muted hover:text-text',
                )}
              >
                {item.icon}
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
