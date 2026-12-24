import React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '../../lib/utils';

export const Tabs = TabsPrimitive.Root;

export const TabsList: React.FC<React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>> = ({
  className,
  ...props
}) => {
  const isGrid = Boolean(className?.includes('grid'));
  return (
    <TabsPrimitive.List
      className={cn(
        !isGrid && 'inline-flex h-8 items-center justify-center',
        'rounded-lg bg-surface-container-lowest p-1 text-muted-foreground border border-border',
        className
      )}
      {...props}
    />
  );
};

export const TabsTrigger: React.FC<
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
> = ({ className, ...props }) => (
  <TabsPrimitive.Trigger
    className={cn(
      'inline-flex items-center justify-center whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-all focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-primary-container data-[state=active]:text-white cursor-pointer',
      className
    )}
    {...props}
  />
);

export const TabsContent: React.FC<
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
> = ({ className, ...props }) => (
  <TabsPrimitive.Content className={cn('mt-2 focus-visible:outline-none', className)} {...props} />
);
