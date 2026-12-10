import { cn } from '@/lib/cn';

export interface SpinnerProps {
  label?: string;
  size?: 'sm' | 'md';
  fullScreen?: boolean;
  className?: string;
}

export function Spinner({
  label = 'Carregando…',
  size = 'md',
  fullScreen = false,
  className,
}: SpinnerProps) {
  const dimension = size === 'sm' ? 'h-4 w-4' : 'h-6 w-6';

  const content = (
    <span role="status" className={cn('inline-flex items-center gap-2', className)}>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        className={cn('animate-spin', dimension)}
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth="3"
          className="opacity-25"
        />
        <path
          d="M12 3a9 9 0 0 1 9 9"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <span className={size === 'sm' ? 'sr-only' : 'text-sm text-muted'}>
        {label}
      </span>
    </span>
  );

  if (fullScreen) {
    return (
      <div className="flex min-h-64 items-center justify-center">{content}</div>
    );
  }

  return content;
}
