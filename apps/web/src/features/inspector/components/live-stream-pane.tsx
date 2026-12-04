'use client';

import * as React from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Activity } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { CapturedRequestSummaryDto } from '@hooklab/shared';
import { MotionItem } from '@/components/motion/motion-item';
import { MethodBadge } from '@/components/shared/method-badge';
import { RelativeTime } from '@/components/shared/relative-time';
import { StatusBadge } from '@/components/shared/status-badge';
import { useEndpointRequestsQuery } from '@/features/inspector/hooks/use-requests';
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

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tagName = target.tagName;
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }
  if (target.isContentEditable || target.closest('.cm-editor')) {
    return true;
  }
  return false;
}

export function LiveStreamPane({ freshRequestIds, onRequestSelect }: LiveStreamPaneProps) {
  const t = useTranslations('ide.stream');
  const selectedEndpointId = useUiStore((state) => state.selectedEndpointId);
  const selectedRequestId = useUiStore((state) => state.selectedRequestId);
  const setSelectedRequestId = useUiStore((state) => state.setSelectedRequestId);

  const requestsQuery = useEndpointRequestsQuery(selectedEndpointId);
  const items: readonly CapturedRequestSummaryDto[] = React.useMemo(
    () => requestsQuery.data?.items ?? [],
    [requestsQuery.data?.items],
  );

  const parentRef = React.useRef<HTMLDivElement | null>(null);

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

  // Keyboard navigation: J / ArrowDown (next), K / ArrowUp (previous)
  React.useEffect(() => {
    if (items.length === 0) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const isNext = event.key === 'j' || event.key === 'J' || event.key === 'ArrowDown';
      const isPrev = event.key === 'k' || event.key === 'K' || event.key === 'ArrowUp';
      if (!isNext && !isPrev) return;

      event.preventDefault();
      const currentIndex = items.findIndex((item) => item.id === selectedRequestId);
      const nextIndex = isNext
        ? Math.min(items.length - 1, currentIndex === -1 ? 0 : currentIndex + 1)
        : Math.max(0, currentIndex === -1 ? 0 : currentIndex - 1);

      const targetItem = items[nextIndex];
      if (targetItem) {
        setSelectedRequestId(targetItem.id);
        virtualizer.scrollToIndex(nextIndex, { align: 'auto' });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [items, selectedRequestId, setSelectedRequestId, virtualizer]);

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

      {!selectedEndpointId ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <Activity className="h-5 w-5 text-text-secondary/50" />
          <p className="text-xs text-text-secondary">{t('noEndpoint')}</p>
        </div>
      ) : requestsQuery.isLoading ? (
        <div className="space-y-2 p-3">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="h-14 animate-pulse rounded-md bg-surface" />
          ))}
        </div>
      ) : requestsQuery.isError ? (
        <div className="m-3 rounded-md border border-status-error/30 bg-status-error/10 p-3 text-xs text-status-error">
          {t('loadError')}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <Activity className="h-5 w-5 text-text-secondary/50" />
          <p className="text-xs font-medium text-text-primary">{t('emptyTitle')}</p>
          <p className="max-w-[220px] text-[11px] text-text-secondary">{t('emptyHint')}</p>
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
