import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-primary-container text-white shadow-xs hover:brightness-110',
        secondary: 'bg-surface-container-high text-on-surface border border-border hover:bg-surface-container-highest',
        outline: 'border border-border bg-transparent text-on-surface hover:bg-surface-container-high',
        ghost: 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface',
        destructive: 'bg-error-container/80 text-error border border-error/30 hover:bg-error-container',
      },
      size: {
        default: 'h-8 px-3 py-1.5',
        sm: 'h-7 px-2.5 text-[11px]',
        lg: 'h-9 px-4',
        icon: 'h-8 w-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button: React.FC<ButtonProps> = ({
  className,
  variant,
  size,
  type = 'button',
  ...props
}) => (
  <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
);
