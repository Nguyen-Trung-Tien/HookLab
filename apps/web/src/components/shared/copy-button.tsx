'use client';

import * as React from 'react';
import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
  size?: 'sm' | 'icon';
}

/**
 * Clipboard copy button with transient visual confirmation.
 */
export function CopyButton({ value, label, className, size = 'icon' }: CopyButtonProps) {
  const t = useTranslations('common');
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopy = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard API may fail in restricted contexts; ignore silently
    }
  };

  const buttonLabel = label ?? (copied ? t('copied') : t('copy'));

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size={size}
          onClick={handleCopy}
          aria-label={buttonLabel}
          className={cn(
            'text-text-secondary hover:text-text-primary',
            size === 'sm' ? 'h-7 gap-1.5 px-2 text-xs' : 'h-7 w-7',
            className,
          )}
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-status-success" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {size === 'sm' && label ? <span>{copied ? t('copied') : label}</span> : null}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{copied ? t('copied') : buttonLabel}</TooltipContent>
    </Tooltip>
  );
}
