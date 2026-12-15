import React from 'react';
import * as LabelPrimitive from '@radix-ui/react-label';
import { cn } from '../../lib/utils';

export const Label: React.FC<React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>> = ({
  className,
  ...props
}) => (
  <LabelPrimitive.Root
    className={cn('text-[11px] font-medium leading-none text-muted-foreground', className)}
    {...props}
  />
);
