import { cn } from '@/lib/utils';

const METHOD_COLOR_MAP: Record<string, string> = {
  GET: 'border-blue-500/30 bg-blue-500/10 text-blue-500 dark:text-blue-400',
  POST: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  PUT: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',
  PATCH: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',
  DELETE: 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400',
  OPTIONS: 'border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400',
  HEAD: 'border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400',
};

export interface MethodBadgeProps {
  method: string;
  className?: string;
}

/**
 * Semantic HTTP method badge following HookLab Design System colors.
 */
export function MethodBadge({ method, className }: MethodBadgeProps) {
  const normalized = method.toUpperCase();
  const colorClasses =
    METHOD_COLOR_MAP[normalized] ?? 'border-border-subtle bg-elevated text-text-secondary';

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase tabular-nums',
        colorClasses,
        className,
      )}
    >
      {normalized}
    </span>
  );
}
