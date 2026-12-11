import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className }: CardProps) {
  return (
    <section
      className={cn(
        'rounded-card border border-default bg-surface p-4 shadow-sm',
        className,
      )}
    >
      {children}
    </section>
  );
}
