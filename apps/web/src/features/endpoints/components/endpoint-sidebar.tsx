'use client';

import * as React from 'react';
import { Plus, Radio } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { hasPermission, PERMISSION_ACTIONS } from '@hooklab/shared';
import { CopyButton } from '@/components/shared/copy-button';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { webEnv } from '@/config/env';
import { CreateEndpointDialog } from '@/features/endpoints/components/create-endpoint-dialog';
import { useEndpointsQuery } from '@/features/endpoints/hooks/use-endpoints';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/ui-store';

export interface EndpointSidebarProps {
  onSelectEndpoint?: () => void;
}

export function EndpointSidebar({ onSelectEndpoint }: EndpointSidebarProps) {
  const t = useTranslations('ide.sidebar');
  const tSse = useTranslations('sse');

  const demoRole = useUiStore((state) => state.demoRole);
  const selectedEndpointId = useUiStore((state) => state.selectedEndpointId);
  const setSelectedEndpointId = useUiStore((state) => state.setSelectedEndpointId);
  const sseStatus = useUiStore((state) => state.sseStatus);

  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const endpointsQuery = useEndpointsQuery();
  const canCreateEndpoint = hasPermission(demoRole, PERMISSION_ACTIONS.ENDPOINT_WRITE);

  React.useEffect(() => {
    const list = endpointsQuery.data;
    if (!list || list.length === 0) return;
    if (!selectedEndpointId || !list.some((ep) => ep.id === selectedEndpointId)) {
      const firstEndpoint = list[0];
      if (firstEndpoint) {
        setSelectedEndpointId(firstEndpoint.id);
      }
    }
  }, [endpointsQuery.data, selectedEndpointId, setSelectedEndpointId]);

  const sseDotColor =
    sseStatus === 'connected'
      ? 'bg-status-success'
      : sseStatus === 'connecting' || sseStatus === 'reconnecting'
        ? 'bg-status-warn animate-pulse'
        : 'bg-text-secondary/40';

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-border-subtle px-3">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
            {t('title')}
          </h2>
          <span
            title={tSse(sseStatus)}
            className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-elevated px-1.5 py-0.5 text-[10px] font-medium text-text-secondary"
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', sseDotColor)} />
            <span className="hidden xl:inline">{tSse(sseStatus)}</span>
          </span>
        </div>

        {canCreateEndpoint ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
            className="h-7 gap-1 px-2 text-xs text-accent-primary hover:bg-accent-primary/10 hover:text-accent-primary"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t('newEndpoint')}</span>
          </Button>
        ) : null}
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {endpointsQuery.isLoading ? (
          <div className="space-y-1.5 p-1" aria-busy="true">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="flex flex-col gap-1.5 rounded-md border border-border-subtle/50 bg-elevated/30 px-2.5 py-2"
              >
                <div className="flex items-center gap-2">
                  <Skeleton className="h-2 w-2 rounded-full" />
                  <Skeleton className="h-3.5 w-28" />
                </div>
                <Skeleton className="h-3 w-36" />
              </div>
            ))}
          </div>
        ) : endpointsQuery.isError ? (
          <div className="rounded-md border border-status-error/30 bg-status-error/10 p-3 text-xs text-status-error">
            {t('loadError')}
          </div>
        ) : !endpointsQuery.data || endpointsQuery.data.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-3 py-8 text-center">
            <Radio className="h-5 w-5 text-text-secondary/60" />
            <p className="text-xs text-text-secondary">{t('empty')}</p>
            {canCreateEndpoint ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsCreateOpen(true)}
                className="mt-1 h-7 text-xs"
              >
                <Plus className="mr-1 h-3 w-3" />
                {t('newEndpoint')}
              </Button>
            ) : null}
          </div>
        ) : (
          <ul className="space-y-1" role="listbox" aria-label={t('title')}>
            {endpointsQuery.data.map((endpoint) => {
              const isSelected = endpoint.id === selectedEndpointId;
              const ingestUrl = `${webEnv.NEXT_PUBLIC_API_URL}/m/${endpoint.slug}`;

              return (
                <li key={endpoint.id}>
                  <div
                    role="option"
                    aria-selected={isSelected}
                    tabIndex={0}
                    onClick={() => {
                      setSelectedEndpointId(endpoint.id);
                      onSelectEndpoint?.();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedEndpointId(endpoint.id);
                        onSelectEndpoint?.();
                      }
                    }}
                    className={cn(
                      'group flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-2 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-primary',
                      isSelected
                        ? 'border-accent-primary/40 bg-accent-primary/10 text-text-primary'
                        : 'border-transparent hover:bg-elevated text-text-secondary hover:text-text-primary',
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            'h-1.5 w-1.5 shrink-0 rounded-full',
                            endpoint.isActive ? 'bg-status-success' : 'bg-text-secondary/40',
                          )}
                        />
                        <span className="truncate text-xs font-medium text-text-primary">
                          {endpoint.name}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[11px] text-text-secondary">
                        /m/{endpoint.slug}
                      </div>
                    </div>

                    <CopyButton
                      value={ingestUrl}
                      label={t('copyUrl')}
                      className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <CreateEndpointDialog open={isCreateOpen} onOpenChange={setIsCreateOpen} />
    </div>
  );
}
