'use client';

import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

export interface RelativeTimeProps {
  isoDate: string;
  className?: string;
}

function formatRelative(isoDate: string, locale: string, justNowLabel: string): string {
  const targetMs = Date.parse(isoDate);
  if (Number.isNaN(targetMs)) return '—';

  const diffSeconds = Math.round((targetMs - Date.now()) / 1000);
  const absSeconds = Math.abs(diffSeconds);

  if (absSeconds < 5) {
    return justNowLabel;
  }

  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'narrow' });

  if (absSeconds < 60) {
    return rtf.format(diffSeconds, 'second');
  }
  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) {
    return rtf.format(diffMinutes, 'minute');
  }
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) {
    return rtf.format(diffHours, 'hour');
  }
  const diffDays = Math.round(diffHours / 24);
  return rtf.format(diffDays, 'day');
}

/**
 * Hydration-safe relative timestamp. Renders deterministic placeholder on SSR
 * and formats relative time only after mounting on the client.
 */
export function RelativeTime({ isoDate, className }: RelativeTimeProps) {
  const locale = useLocale();
  const t = useTranslations('common');
  const [mounted, setMounted] = React.useState(false);
  const [, setTick] = React.useState(0);

  React.useEffect(() => {
    setMounted(true);
    const interval = window.setInterval(() => {
      setTick((prev) => prev + 1);
    }, 10_000);
    return () => window.clearInterval(interval);
  }, []);

  const label = mounted ? formatRelative(isoDate, locale, t('justNow')) : '—';

  return (
    <time
      dateTime={isoDate}
      title={isoDate}
      className={cn('font-mono text-[11px] text-text-secondary tabular-nums', className)}
    >
      {label}
    </time>
  );
}
