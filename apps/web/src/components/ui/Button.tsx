import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { Spinner } from './Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
}

const BASE =
  'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-card px-5 text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-strong',
  secondary: 'border border-default bg-surface text-text hover:bg-surface-alt',
  ghost: 'text-primary hover:bg-surface-alt',
  danger: 'bg-danger text-on-danger hover:opacity-90',
};

export function Button({
  variant = 'primary',
  loading = false,
  fullWidth = false,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled === true || loading}
      aria-busy={loading ? true : undefined}
      className={cn(BASE, VARIANTS[variant], fullWidth && 'w-full', className)}
    >
      {loading ? <Spinner size="sm" /> : null}
      {children}
    </button>
  );
}
