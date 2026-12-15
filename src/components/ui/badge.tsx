import React from 'react';
import { cn } from '../../lib/utils';

export type BadgeVariant = 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'destructive';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const BADGE_VARIANTS: Record<BadgeVariant, string> = {
  default: 'bg-primary-container/15 text-primary border-primary-container/30',
  secondary: 'bg-surface-container-high text-on-surface-variant border-border',
  outline: 'bg-transparent text-on-surface-variant border-border',
  success: 'bg-success/15 text-success border-success/30',
  warning: 'bg-warning/15 text-warning border-warning/30',
  destructive: 'bg-error-container/35 text-error border-error/30',
};

export const Badge: React.FC<BadgeProps> = ({
  className,
  variant = 'secondary',
  ...props
}) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap',
      BADGE_VARIANTS[variant],
      className
    )}
    {...props}
  />
);
