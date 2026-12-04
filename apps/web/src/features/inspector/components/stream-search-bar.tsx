'use client';

import * as React from 'react';
import { Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { HttpMethodSchema } from '@hooklab/shared';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/ui-store';

const STATUS_OPTIONS = [
  '200',
  '201',
  '204',
  '400',
  '401',
  '403',
  '404',
  '410',
  '422',
  '429',
  '500',
  '502',
] as const;

const METHOD_OPTIONS = HttpMethodSchema.options;

export function isJsonbQueryExpression(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return trimmed.startsWith('{') || trimmed.includes('=');
}

export interface StreamSearchBarProps {
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  isQueryError?: boolean;
}

export function StreamSearchBar({ searchInputRef, isQueryError = false }: StreamSearchBarProps) {
  const t = useTranslations('ide.stream.filters');

  const streamMethodFilter = useUiStore((state) => state.streamMethodFilter);
  const streamStatusFilter = useUiStore((state) => state.streamStatusFilter);
  const streamSearchInput = useUiStore((state) => state.streamSearchInput);
  const setStreamMethodFilter = useUiStore((state) => state.setStreamMethodFilter);
  const setStreamStatusFilter = useUiStore((state) => state.setStreamStatusFilter);
  const setStreamSearchInput = useUiStore((state) => state.setStreamSearchInput);
  const resetStreamFilters = useUiStore((state) => state.resetStreamFilters);

  const isJsonbMode = isJsonbQueryExpression(streamSearchInput);
  const hasAnyFilter =
    streamMethodFilter !== 'ALL' ||
    streamStatusFilter !== 'ALL' ||
    streamSearchInput.trim().length > 0;

  return (
    <div className="shrink-0 space-y-2 border-b border-border-subtle bg-surface/60 px-3 py-2.5">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-text-secondary" />
        <TooltipProvider delayDuration={250}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Input
                ref={searchInputRef}
                value={streamSearchInput}
                onChange={(e) => setStreamSearchInput(e.target.value)}
                placeholder={t('searchPlaceholder')}
                aria-label={t('searchPlaceholder')}
                className={cn(
                  'h-7 pr-14 pl-8 font-mono text-[11px]',
                  isJsonbMode && 'border-accent-primary/60',
                  isQueryError && isJsonbMode && 'border-status-error',
                )}
              />
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-xs font-mono text-[11px]">
              {t('jsonbHint')}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <div className="absolute right-1.5 flex items-center gap-1">
          {isJsonbMode ? (
            <span className="rounded bg-accent-primary/15 px-1 py-0.5 font-mono text-[9px] font-semibold text-accent-primary">
              JSONB
            </span>
          ) : null}
          {streamSearchInput.length > 0 ? (
            <button
              type="button"
              onClick={() => setStreamSearchInput('')}
              aria-label={t('clearSearch')}
              className="rounded p-0.5 text-text-secondary hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-primary"
            >
              <X className="h-3 w-3" />
            </button>
          ) : (
            <kbd className="hidden rounded border border-border-subtle bg-canvas px-1 font-mono text-[10px] text-text-secondary sm:inline">
              /
            </kbd>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <Select value={streamMethodFilter} onValueChange={setStreamMethodFilter}>
          <SelectTrigger className="h-7 flex-1 bg-canvas px-2 font-mono text-[11px]">
            <SelectValue placeholder={t('methodAll')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL" className="font-mono text-xs">
              {t('methodAll')}
            </SelectItem>
            {METHOD_OPTIONS.map((method) => (
              <SelectItem key={method} value={method} className="font-mono text-xs">
                {method}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={streamStatusFilter} onValueChange={setStreamStatusFilter}>
          <SelectTrigger className="h-7 flex-1 bg-canvas px-2 font-mono text-[11px]">
            <SelectValue placeholder={t('statusAll')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL" className="font-mono text-xs">
              {t('statusAll')}
            </SelectItem>
            {STATUS_OPTIONS.map((status) => (
              <SelectItem key={status} value={status} className="font-mono text-xs tabular-nums">
                {status}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasAnyFilter ? (
          <button
            type="button"
            onClick={resetStreamFilters}
            title={t('clearAll')}
            className="h-7 shrink-0 rounded border border-border-subtle bg-canvas px-2 text-[11px] text-text-secondary transition-colors hover:bg-elevated hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-primary"
          >
            {t('clearAll')}
          </button>
        ) : null}
      </div>

      {isQueryError && isJsonbMode ? (
        <p className="text-[11px] text-status-error">{t('invalidJsonQuery')}</p>
      ) : null}
    </div>
  );
}
