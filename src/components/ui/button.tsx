import React from 'react';
import { cn } from '../../lib/utils';

export type ButtonVariant = 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive';
export type ButtonSize = 'default' | 'sm' | 'xs' | 'icon';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  default:
    'bg-primary-container text-white shadow-xs hover:brightness-110 active:scale-[0.98]',
  secondary:
    'bg-surface-container-high text-on-surface border border-border hover:bg-surface-container-highest',
  outline:
    'border border-border bg-transparent text-on-surface hover:bg-surface-container-high',
  ghost:
    'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface',
  destructive:
    'bg-error-container/80 text-error border border-error/30 hover:bg-error-container',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  default: 'h-9 px-3.5 py-2 text-xs font-medium rounded-lg',
  sm: 'h-8 px-2.5 py-1.5 text-xs font-medium rounded-lg',
  xs: 'h-7 px-2 py-1 text-[11px] font-medium rounded-md',
  icon: 'h-8 w-8 rounded-lg',
};

export const Button: React.FC<ButtonProps> = ({
  className,
  variant = 'default',
  size = 'default',
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    className={cn(
      'inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
      VARIANT_CLASSES[variant],
      SIZE_CLASSES[size],
      className
    )}
    {...props}
  />
);
