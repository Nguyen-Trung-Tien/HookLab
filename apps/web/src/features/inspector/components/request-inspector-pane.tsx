'use client';

import * as React from 'react';
import { Play, Terminal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  type CapturedRequestDetailDto,
  hasPermission,
  PERMISSION_ACTIONS,
} from '@hooklab/shared';
import { AnimatedTabs, type AnimatedTabOption } from '@/components/motion/animated-tabs';
import { CopyButton } from '@/components/shared/copy-button';
import { JsonViewer } from '@/components/shared/json-viewer';
import { MethodBadge } from '@/components/shared/method-badge';
import { RelativeTime } from '@/components/shared/relative-time';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { webEnv } from '@/config/env';
import { JsonDiffViewer } from '@/features/inspector/components/json-diff-viewer';
import { useRequestDetailQuery } from '@/features/inspector/hooks/use-requests';
import { cn } from '@/lib/utils';
import { type InspectorTab, useUiStore } from '@/stores/ui-store';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(2)} KB`;
}

function buildCurlCommand(detail: CapturedRequestDetailDto): string {
  const url = `${webEnv.NEXT_PUBLIC_API_URL}${detail.path}`;
  const parts = [`curl -X ${detail.method} '${url}'`];

  for (const [key, value] of Object.entries(detail.headers)) {
    const lower = key.toLowerCase();
    if (lower === 'host' || lower === 'content-length') continue;
    const escaped = value.replace(/'/g, "'\\''");
    parts.push(`  -H '${key}: ${escaped}'`);
  }

  if (detail.bodyRaw && detail.bodyRaw.length > 0) {
    const escapedBody = detail.bodyRaw.replace(/'/g, "'\\''");
    parts.push(`  --data-raw '${escapedBody}'`);
  }

  return parts.join(' \\\n');
}

function resolveBodyContent(
  detail: CapturedRequestDetailDto,
  mode: 'json' | 'raw',
  emptyFallback: string,
): { text: string; isJsonValid: boolean } {
  if (mode === 'raw') {
    return {
      text: detail.bodyRaw ?? emptyFallback,
      isJsonValid: false,
    };
  }

  if (detail.bodyJson !== null && detail.bodyJson !== undefined) {
    return {
      text: JSON.stringify(detail.bodyJson, null, 2),
      isJsonValid: true,
    };
  }

  if (detail.bodyRaw) {
    try {
      const parsed: unknown = JSON.parse(detail.bodyRaw);
      return {
        text: JSON.stringify(parsed, null, 2),
        isJsonValid: true,
      };
    } catch {
      return {
        text: detail.bodyRaw,
        isJsonValid: false,
      };
    }
  }

  return {
    text: emptyFallback,
    isJsonValid: false,
  };
}

export function RequestInspectorPane() {
  const t = useTranslations('ide.inspector');

  const demoRole = useUiStore((state) => state.demoRole);
  const selectedRequestId = useUiStore((state) => state.selectedRequestId);
  const activeInspectorTab = useUiStore((state) => state.activeInspectorTab);
  const setActiveInspectorTab = useUiStore((state) => state.setActiveInspectorTab);
  const bodyViewMode = useUiStore((state) => state.bodyViewMode);
  const setBodyViewMode = useUiStore((state) => state.setBodyViewMode);
  const setReplayDrawerOpen = useUiStore((state) => state.setReplayDrawerOpen);

  const canReplay = hasPermission(demoRole, PERMISSION_ACTIONS.REPLAY_EXECUTE);

  const [wrapLines, setWrapLines] = React.useState(true);
  const detailQuery = useRequestDetailQuery(selectedRequestId);

  const tabs: readonly AnimatedTabOption<InspectorTab>[] = React.useMemo(() => {
    const headerCount = detailQuery.data ? Object.keys(detailQuery.data.headers).length : null;
    return [
      { value: 'overview', label: t('tabs.overview') },
      {
        value: 'headers',
        label: t('tabs.headers'),
        badge:
          headerCount !== null ? (
            <span className="rounded bg-elevated px-1 py-0.5 font-mono text-[10px] text-text-secondary tabular-nums">
              {headerCount}
            </span>
          ) : null,
      },
      { value: 'body', label: t('tabs.body') },
      { value: 'diff', label: t('tabs.diff') },
    ];
  }, [detailQuery.data, t]);

  if (!selectedRequestId) {
    return (
      <div className="flex h-full flex-col bg-canvas">
        <div className="flex h-10 shrink-0 items-center border-b border-border-subtle px-4">
          <h2 className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
            {t('title')}
          </h2>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <Terminal className="h-5 w-5 text-text-secondary/50" />
          <p className="max-w-xs text-xs text-text-secondary">{t('placeholder')}</p>
        </div>
      </div>
    );
  }

  if (detailQuery.isLoading) {
    return (
      <div className="flex h-full flex-col bg-canvas" aria-busy="true">
        <div className="flex h-10 shrink-0 items-center justify-between border-b border-border-subtle px-4">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-4 w-44" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-7 w-24" />
          </div>
        </div>
        <div className="flex h-10 shrink-0 items-center gap-4 border-b border-border-subtle px-4">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-12" />
          <Skeleton className="h-4 w-10" />
        </div>
        <div className="space-y-4 p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-md border border-border-subtle bg-surface p-3"
              >
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-24" />
              </div>
            ))}
          </div>
          <Skeleton className="h-48 w-full rounded-md" />
        </div>
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="flex h-full flex-col bg-canvas">
        <div className="flex h-10 shrink-0 items-center border-b border-border-subtle px-4">
          <h2 className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
            {t('title')}
          </h2>
        </div>
        <div className="m-4 rounded-md border border-status-error/30 bg-status-error/10 p-3 text-xs text-status-error">
          {t('loadError')}
        </div>
      </div>
    );
  }

  const detail = detailQuery.data;
  const headerEntries = Object.entries(detail.headers);
  const queryEntries = Object.entries(detail.queryParams);
  const bodyContent = resolveBodyContent(detail, bodyViewMode, t('bodyEmpty'));

  return (
    <div className="flex h-full min-w-0 flex-col bg-canvas">
      {/* Inspector Header */}
      <div className="flex min-h-10 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-4 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <MethodBadge method={detail.method} />
          <span className="truncate font-mono text-xs font-medium text-text-primary">
            {detail.path}
          </span>
          <StatusBadge status={detail.responseStatus} />
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setReplayDrawerOpen(true)}
            title={canReplay ? t('replayHint') : t('replayViewerHint')}
            className="h-7 gap-1.5 border-border-subtle bg-surface px-2.5 text-xs"
          >
            <Play className="h-3 w-3 text-accent-primary" />
            <span>{t('replay')}</span>
            {canReplay ? (
              <kbd className="hidden rounded border border-border-subtle bg-canvas px-1 font-mono text-[10px] text-text-secondary sm:inline">
                R
              </kbd>
            ) : null}
          </Button>
          <CopyButton
            value={buildCurlCommand(detail)}
            label={t('copyCurl')}
            size="sm"
            className="border border-border-subtle bg-surface"
          />
        </div>
      </div>

      {/* Animated Tabs */}
      <AnimatedTabs
        tabs={tabs}
        value={activeInspectorTab}
        onValueChange={setActiveInspectorTab}
        ariaLabel={t('title')}
      />

      {/* Tab Content */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {activeInspectorTab === 'overview' ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-border-subtle bg-surface p-3">
                <div className="text-[11px] text-text-secondary">{t('overview.status')}</div>
                <div className="mt-1">
                  <StatusBadge status={detail.responseStatus} />
                </div>
              </div>

              <div className="rounded-md border border-border-subtle bg-surface p-3">
                <div className="text-[11px] text-text-secondary">{t('overview.latency')}</div>
                <div className="mt-1 font-mono text-xs font-medium text-text-primary tabular-nums">
                  {detail.latencyMs} ms
                </div>
              </div>

              <div className="rounded-md border border-border-subtle bg-surface p-3">
                <div className="text-[11px] text-text-secondary">{t('overview.size')}</div>
                <div className="mt-1 font-mono text-xs font-medium text-text-primary tabular-nums">
                  {formatBytes(detail.bodySizeBytes)}
                </div>
              </div>

              <div className="rounded-md border border-border-subtle bg-surface p-3">
                <div className="text-[11px] text-text-secondary">{t('overview.sourceIp')}</div>
                <div className="mt-1 font-mono text-xs text-text-primary">
                  {detail.sourceIp ?? '—'}
                </div>
              </div>

              <div className="rounded-md border border-border-subtle bg-surface p-3">
                <div className="text-[11px] text-text-secondary">{t('overview.receivedAt')}</div>
                <div className="mt-1 flex items-center gap-2">
                  <RelativeTime isoDate={detail.createdAt} className="text-xs text-text-primary" />
                </div>
              </div>

              <div className="rounded-md border border-border-subtle bg-surface p-3">
                <div className="text-[11px] text-text-secondary">{t('overview.matchedRule')}</div>
                <div className="mt-1 truncate font-mono text-xs text-text-primary">
                  {detail.matchedRuleId ?? t('overview.defaultResponse')}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
                {t('overview.queryParams')}
              </h3>
              {queryEntries.length === 0 ? (
                <p className="rounded-md border border-border-subtle bg-surface px-3 py-2 text-xs text-text-secondary">
                  {t('overview.noQueryParams')}
                </p>
              ) : (
                <div className="overflow-hidden rounded-md border border-border-subtle bg-surface">
                  <table className="w-full text-left text-xs">
                    <tbody>
                      {queryEntries.map(([key, value]) => (
                        <tr key={key} className="border-b border-border-subtle last:border-b-0">
                          <td className="w-1/3 px-3 py-2 font-mono text-text-secondary">{key}</td>
                          <td className="px-3 py-2 font-mono break-all text-text-primary">
                            {typeof value === 'string' ? value : JSON.stringify(value)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : null}

        {activeInspectorTab === 'headers' ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
                {t('headersTitle')}
              </h3>
              <CopyButton
                value={JSON.stringify(detail.headers, null, 2)}
                label={t('copyAllHeaders')}
                size="sm"
              />
            </div>

            {headerEntries.length === 0 ? (
              <p className="rounded-md border border-border-subtle bg-surface px-3 py-2 text-xs text-text-secondary">
                {t('headersEmpty')}
              </p>
            ) : (
              <div className="overflow-hidden rounded-md border border-border-subtle bg-surface">
                <table className="w-full text-left text-xs">
                  <tbody>
                    {headerEntries.map(([key, value]) => (
                      <tr
                        key={key}
                        className="group border-b border-border-subtle last:border-b-0 hover:bg-elevated/60"
                      >
                        <td className="w-1/3 px-3 py-2 align-top font-mono text-text-secondary">
                          {key}
                        </td>
                        <td className="px-3 py-2 align-top font-mono break-all text-text-primary">
                          {value}
                        </td>
                        <td className="w-10 px-2 py-1.5 text-right align-top">
                          <CopyButton
                            value={`${key}: ${value}`}
                            className="opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}

        {activeInspectorTab === 'body' ? (
          <div className="flex h-full flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-md border border-border-subtle bg-surface p-0.5">
                <button
                  type="button"
                  onClick={() => setBodyViewMode('json')}
                  className={cn(
                    'rounded px-2.5 py-1 text-xs font-medium transition-colors',
                    bodyViewMode === 'json'
                      ? 'bg-elevated text-text-primary'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  {t('bodyModes.json')}
                </button>
                <button
                  type="button"
                  onClick={() => setBodyViewMode('raw')}
                  className={cn(
                    'rounded px-2.5 py-1 text-xs font-medium transition-colors',
                    bodyViewMode === 'raw'
                      ? 'bg-elevated text-text-primary'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  {t('bodyModes.raw')}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setWrapLines((prev) => !prev)}
                  className="h-7 px-2 text-xs"
                >
                  {wrapLines ? t('wrapOn') : t('wrapOff')}
                </Button>
                <CopyButton value={bodyContent.text} label={t('copyBody')} size="sm" />
              </div>
            </div>

            <JsonViewer
              value={bodyContent.text}
              mode={bodyViewMode === 'json' && bodyContent.isJsonValid ? 'json' : 'raw'}
              wrapLines={wrapLines}
              className="min-h-[260px] flex-1"
            />
          </div>
        ) : null}

        {activeInspectorTab === 'diff' ? <JsonDiffViewer baseRequest={detail} /> : null}
      </div>
    </div>
  );
}
