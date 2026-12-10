import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-2 rounded-card border border-dashed border-default bg-surface px-6 py-10 text-center',
        className,
      )}
    >
      <p className="text-base font-semibold text-text">{title}</p>
      {description ? (
        <p className="max-w-prose text-sm text-muted">{description}</p>
      ) : null}
      {action}
    </div>
  );
}
