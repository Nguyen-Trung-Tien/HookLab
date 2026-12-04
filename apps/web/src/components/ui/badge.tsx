import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-mono font-medium transition-colors tabular-nums',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-accent-primary/15 text-accent-primary',
        secondary: 'border-border-subtle bg-elevated text-text-secondary',
        success: 'border-status-success/30 bg-status-success/15 text-status-success',
        warning: 'border-status-warn/30 bg-status-warn/15 text-status-warn',
        destructive: 'border-status-error/30 bg-status-error/15 text-status-error',
        outline: 'border-border-subtle text-text-primary',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
