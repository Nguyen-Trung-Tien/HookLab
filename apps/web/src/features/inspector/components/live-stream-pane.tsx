'use client';

import * as React from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Activity } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { CapturedRequestSummaryDto } from '@hooklab/shared';
import { MotionItem } from '@/components/motion/motion-item';
import { CopyButton } from '@/components/shared/copy-button';
import { MethodBadge } from '@/components/shared/method-badge';
import { RelativeTime } from '@/components/shared/relative-time';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { webEnv } from '@/config/env';
import { useEndpointsQuery } from '@/features/endpoints/hooks/use-endpoints';
import {
  isJsonbQueryExpression,
  StreamSearchBar,
} from '@/features/inspector/components/stream-search-bar';
import {
  type RequestStreamFilters,
  useEndpointRequestsQuery,
} from '@/features/inspector/hooks/use-requests';
import { useKeyboardShortcuts } from '@/hooks/use-keyboard-shortcuts';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/ui-store';

export interface LiveStreamPaneProps {
  freshRequestIds: ReadonlySet<string>;
  onRequestSelect?: (requestId: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function LiveStreamPane({ freshRequestIds, onRequestSelect }: LiveStreamPaneProps) {
  const t = useTranslations('ide.stream');
  const selectedEndpointId = useUiStore((state) => state.selectedEndpointId);
  const selectedRequestId = useUiStore((state) => state.selectedRequestId);
  const setSelectedRequestId = useUiStore((state) => state.setSelectedRequestId);
  const streamMethodFilter = useUiStore((state) => state.streamMethodFilter);
  const streamStatusFilter = useUiStore((state) => state.streamStatusFilter);
  const streamSearchInput = useUiStore((state) => state.streamSearchInput);
  const resetStreamFilters = useUiStore((state) => state.resetStreamFilters);

  const endpointsQuery = useEndpointsQuery();
  const activeEndpoint = React.useMemo(
    () => endpointsQuery.data?.find((ep) => ep.id === selectedEndpointId) ?? null,
    [endpointsQuery.data, selectedEndpointId],
  );

  const [debouncedSearch, setDebouncedSearch] = React.useState(streamSearchInput);
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(streamSearchInput);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [streamSearchInput]);

  const filters = React.useMemo<RequestStreamFilters>(() => {
    const next: RequestStreamFilters = {};
    if (streamMethodFilter !== 'ALL') {
      next.method = streamMethodFilter;
    }
    if (streamStatusFilter !== 'ALL') {
      const parsed = Number(streamStatusFilter);
      if (Number.isInteger(parsed)) {
        next.status = parsed;
      }
    }
    const trimmed = debouncedSearch.trim();
    if (trimmed.length > 0) {
      if (isJsonbQueryExpression(trimmed)) {
        next.jsonQuery = trimmed;
      } else {
        next.q = trimmed;
      }
    }
    return next;
  }, [debouncedSearch, streamMethodFilter, streamStatusFilter]);

  const requestsQuery = useEndpointRequestsQuery(selectedEndpointId, filters);
  const items: readonly CapturedRequestSummaryDto[] = React.useMemo(
    () => requestsQuery.data?.items ?? [],
    [requestsQuery.data?.items],
  );

  const parentRef = React.useRef<HTMLDivElement | null>(null);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 68,
    overscan: 10,
    getItemKey: (index) => items[index]?.id ?? index,
  });

  // Auto-select first request if none selected when items load
  React.useEffect(() => {
    if (!selectedRequestId && items.length > 0 && items[0]) {
      setSelectedRequestId(items[0].id);
    }
  }, [items, selectedRequestId, setSelectedRequestId]);

  const selectByOffset = React.useCallback(
    (delta: 1 | -1) => {
      if (items.length === 0) return;
      const currentIndex = items.findIndex((item) => item.id === selectedRequestId);
      const nextIndex =
        delta === 1
          ? Math.min(items.length - 1, currentIndex === -1 ? 0 : currentIndex + 1)
          : Math.max(0, currentIndex === -1 ? 0 : currentIndex - 1);

      const targetItem = items[nextIndex];
      if (targetItem) {
        setSelectedRequestId(targetItem.id);
        virtualizer.scrollToIndex(nextIndex, { align: 'auto' });
      }
    },
    [items, selectedRequestId, setSelectedRequestId, virtualizer],
  );

  useKeyboardShortcuts({
    onNextRequest: () => selectByOffset(1),
    onPrevRequest: () => selectByOffset(-1),
    onFocusSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
  });

  const hasActiveFilters =
    streamMethodFilter !== 'ALL' ||
    streamStatusFilter !== 'ALL' ||
    debouncedSearch.trim().length > 0;

  const sampleCurl = React.useMemo(() => {
    const slug = activeEndpoint?.slug ?? 'your-endpoint';
    const targetUrl = `${webEnv.NEXT_PUBLIC_API_URL}/m/${slug}/webhook`;
    return `curl -X POST '${targetUrl}' \\\n  -H 'Content-Type: application/json' \\\n  -d '{"event":"payment.succeeded","amount":5000}'`;
  }, [activeEndpoint?.slug]);

  return (
    <div className="flex h-full flex-col bg-canvas">
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-border-subtle px-3">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
            {t('title')}
          </h2>
          {items.length > 0 ? (
            <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-text-secondary tabular-nums">
              {items.length}
            </span>
          ) : null}
        </div>
        <span className="hidden font-mono text-[10px] text-text-secondary/70 sm:inline">
          J / K
        </span>
      </div>

      {selectedEndpointId ? (
        <StreamSearchBar
          searchInputRef={searchInputRef}
          isQueryError={requestsQuery.isError}
        />
      ) : null}

      {!selectedEndpointId ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <Activity className="h-5 w-5 text-text-secondary/50" />
          <p className="text-xs text-text-secondary">{t('noEndpoint')}</p>
        </div>
      ) : requestsQuery.isLoading ? (
        <div className="divide-y divide-border-subtle" aria-busy="true">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="flex flex-col gap-2 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-11 rounded" />
                  <Skeleton className="h-3.5 w-32" />
                </div>
                <Skeleton className="h-4 w-10 rounded" />
              </div>
              <div className="flex items-center justify-between">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-12" />
              </div>
            </div>
          ))}
        </div>
      ) : requestsQuery.isError ? (
        <div className="m-3 rounded-md border border-status-error/30 bg-status-error/10 p-3 text-xs text-status-error">
          {t('loadError')}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-5 text-center">
          <Activity className="h-5 w-5 text-text-secondary/50" />
          <div className="space-y-1">
            <p className="text-xs font-medium text-text-primary">
              {hasActiveFilters ? t('emptyFilteredTitle') : t('emptyTitle')}
            </p>
            <p className="max-w-[240px] text-[11px] text-text-secondary">
              {hasActiveFilters ? t('emptyFilteredHint') : t('emptyHint')}
            </p>
          </div>
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetStreamFilters}
              className="h-7 border-border-subtle bg-surface text-xs"
            >
              {t('filters.clearAll')}
            </Button>
          ) : (
            <div className="w-full max-w-[280px] rounded-md border border-border-subtle bg-surface text-left">
              <div className="flex items-center justify-between border-b border-border-subtle px-2.5 py-1.5">
                <span className="font-mono text-[10px] font-medium text-text-secondary">
                  {t('quickTestLabel')}
                </span>
                <CopyButton value={sampleCurl} label={t('copyQuickTest')} size="sm" />
              </div>
              <pre className="overflow-x-auto p-2.5 font-mono text-[10px] leading-relaxed text-text-primary">
                {sampleCurl}
              </pre>
            </div>
          )}
        </div>
      ) : (
        <div ref={parentRef} className="flex-1 overflow-y-auto">
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const item = items[virtualRow.index];
              if (!item) return null;

              const isSelected = item.id === selectedRequestId;
              const isFresh = freshRequestIds.has(item.id);

              return (
                <div
                  key={item.id}
                  data-index={virtualRow.index}
                  ref={virtualizer.measureElement}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  <MotionItem isNew={isFresh}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRequestId(item.id);
                        onRequestSelect?.(item.id);
                      }}
                      className={cn(
                        'flex w-full flex-col gap-1.5 border-b border-border-subtle px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent-primary',
                        isSelected
                          ? 'bg-elevated'
                          : 'bg-transparent hover:bg-surface',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <MethodBadge method={item.method} />
                          <span className="truncate font-mono text-xs text-text-primary">
                            {item.path}
                          </span>
                        </div>
                        <StatusBadge status={item.responseStatus} className="shrink-0" />
                      </div>

                      <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-text-secondary tabular-nums">
                        <div className="flex items-center gap-2">
                          <span>{item.latencyMs}ms</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatBytes(item.bodySizeBytes)}</span>
                        </div>
                        <RelativeTime isoDate={item.createdAt} />
                      </div>
                    </button>
                  </MotionItem>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
