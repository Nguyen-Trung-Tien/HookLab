import { cn } from '@/lib/utils';

export interface StatusBadgeProps {
  status: number;
  className?: string;
}

/**
 * Semantic HTTP status code badge (2xx green, 3xx/4xx amber, 5xx red).
 */
export function StatusBadge({ status, className }: StatusBadgeProps) {
  const colorClasses =
    status >= 500
      ? 'border-status-error/30 bg-status-error/10 text-status-error'
      : status >= 300
        ? 'border-status-warn/30 bg-status-warn/10 text-status-warn'
        : status >= 200
          ? 'border-status-success/30 bg-status-success/10 text-status-success'
          : 'border-border-subtle bg-elevated text-text-secondary';

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded border px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums',
        colorClasses,
        className,
      )}
    >
      {status}
    </span>
  );
}
