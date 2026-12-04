'use client';

import * as React from 'react';
import { GitCompare } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { CapturedRequestDetailDto } from '@hooklab/shared';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useEndpointRequestsQuery,
  useRequestDetailQuery,
} from '@/features/inspector/hooks/use-requests';
import { computeLineDiff, type DiffLine } from '@/features/inspector/utils/json-diff';
import { cn } from '@/lib/utils';

type DiffSection = 'body' | 'headers';
type DiffViewMode = 'side-by-side' | 'inline';

function formatBodyForDiff(detail: CapturedRequestDetailDto): string {
  if (detail.bodyJson !== null && detail.bodyJson !== undefined) {
    return JSON.stringify(detail.bodyJson, null, 2);
  }
  if (detail.bodyRaw) {
    try {
      return JSON.stringify(JSON.parse(detail.bodyRaw), null, 2);
    } catch {
      return detail.bodyRaw;
    }
  }
  return '';
}

function formatHeadersForDiff(detail: CapturedRequestDetailDto): string {
  const sorted = Object.keys(detail.headers)
    .sort()
    .reduce<Record<string, string>>((acc, key) => {
      acc[key] = detail.headers[key] ?? '';
      return acc;
    }, {});
  return JSON.stringify(sorted, null, 2);
}

interface SideBySideRow {
  left: DiffLine | null;
  right: DiffLine | null;
}

function buildSideBySideRows(lines: readonly DiffLine[]): SideBySideRow[] {
  const rows: SideBySideRow[] = [];
  let i = 0;

  while (i < lines.length) {
    const current = lines[i]!;
    if (current.kind === 'equal') {
      rows.push({ left: current, right: current });
      i += 1;
      continue;
    }

    const removedBatch: DiffLine[] = [];
    const addedBatch: DiffLine[] = [];

    while (i < lines.length && lines[i]?.kind === 'removed') {
      removedBatch.push(lines[i]!);
      i += 1;
    }
    while (i < lines.length && lines[i]?.kind === 'added') {
      addedBatch.push(lines[i]!);
      i += 1;
    }

    const count = Math.max(removedBatch.length, addedBatch.length);
    for (let k = 0; k < count; k += 1) {
      rows.push({
        left: removedBatch[k] ?? null,
        right: addedBatch[k] ?? null,
      });
    }
  }

  return rows;
}

export interface JsonDiffViewerProps {
  baseRequest: CapturedRequestDetailDto;
}

export function JsonDiffViewer({ baseRequest }: JsonDiffViewerProps) {
  const t = useTranslations('ide.inspector.diff');
  const [compareRequestId, setCompareRequestId] = React.useState<string>('');
  const [section, setSection] = React.useState<DiffSection>('body');
  const [viewMode, setViewMode] = React.useState<DiffViewMode>('side-by-side');

  const requestsQuery = useEndpointRequestsQuery(baseRequest.endpointId);
  const candidateRequests = React.useMemo(
    () => (requestsQuery.data?.items ?? []).filter((item) => item.id !== baseRequest.id),
    [requestsQuery.data?.items, baseRequest.id],
  );

  // Auto-select the next available request if none selected or current selection disappeared
  React.useEffect(() => {
    if (candidateRequests.length === 0) {
      setCompareRequestId('');
      return;
    }
    const stillExists = candidateRequests.some((item) => item.id === compareRequestId);
    if (!stillExists && candidateRequests[0]) {
      setCompareRequestId(candidateRequests[0].id);
    }
  }, [candidateRequests, compareRequestId]);

  const compareQuery = useRequestDetailQuery(compareRequestId || null);

  const leftText = React.useMemo(
    () => (section === 'body' ? formatBodyForDiff(baseRequest) : formatHeadersForDiff(baseRequest)),
    [baseRequest, section],
  );

  const rightText = React.useMemo(() => {
    if (!compareQuery.data) return '';
    return section === 'body'
      ? formatBodyForDiff(compareQuery.data)
      : formatHeadersForDiff(compareQuery.data);
  }, [compareQuery.data, section]);

  const diffResult = React.useMemo(
    () => computeLineDiff(leftText, rightText),
    [leftText, rightText],
  );

  const sideBySideRows = React.useMemo(
    () => (viewMode === 'side-by-side' ? buildSideBySideRows(diffResult.lines) : []),
    [diffResult.lines, viewMode],
  );

  if (candidateRequests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface p-8 text-center">
        <GitCompare className="h-5 w-5 text-text-secondary/60" />
        <p className="text-xs text-text-secondary">{t('noOtherRequests')}</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="shrink-0 text-xs text-text-secondary">{t('compareWith')}</span>
          <Select value={compareRequestId} onValueChange={setCompareRequestId}>
            <SelectTrigger className="h-7 max-w-xs bg-surface font-mono text-xs">
              <SelectValue placeholder={t('selectPlaceholder')} />
            </SelectTrigger>
            <SelectContent>
              {candidateRequests.map((req) => (
                <SelectItem key={req.id} value={req.id} className="font-mono text-xs">
                  {req.method} {req.path} ({req.responseStatus}) · {req.id.slice(0, 8)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-border-subtle bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setSection('body')}
              className={cn(
                'rounded px-2 py-0.5 text-xs font-medium transition-colors',
                section === 'body'
                  ? 'bg-elevated text-text-primary'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              {t('sections.body')}
            </button>
            <button
              type="button"
              onClick={() => setSection('headers')}
              className={cn(
                'rounded px-2 py-0.5 text-xs font-medium transition-colors',
                section === 'headers'
                  ? 'bg-elevated text-text-primary'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              {t('sections.headers')}
            </button>
          </div>

          <div className="inline-flex rounded-md border border-border-subtle bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('side-by-side')}
              className={cn(
                'rounded px-2 py-0.5 text-xs font-medium transition-colors',
                viewMode === 'side-by-side'
                  ? 'bg-elevated text-text-primary'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              {t('modes.sideBySide')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('inline')}
              className={cn(
                'rounded px-2 py-0.5 text-xs font-medium transition-colors',
                viewMode === 'inline'
                  ? 'bg-elevated text-text-primary'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              {t('modes.inline')}
            </button>
          </div>
        </div>
      </div>

      {/* Summary Bar */}
      {compareQuery.data ? (
        <div className="flex items-center justify-between rounded-md border border-border-subtle bg-surface px-3 py-1.5 font-mono text-[11px] tabular-nums">
          <div className="flex items-center gap-3">
            <span className="text-text-secondary">
              {t('baseLabel')}: <strong className="text-text-primary">{baseRequest.id.slice(0, 8)}</strong>
            </span>
            <span className="text-text-secondary">→</span>
            <span className="text-text-secondary">
              {t('targetLabel')}:{' '}
              <strong className="text-text-primary">{compareQuery.data.id.slice(0, 8)}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-status-success">+{diffResult.added}</span>
            <span className="text-status-error">-{diffResult.removed}</span>
          </div>
        </div>
      ) : null}

      {/* Diff Output */}
      {compareQuery.isLoading ? (
        <div className="h-64 animate-pulse rounded-md bg-surface" />
      ) : compareQuery.isError || !compareQuery.data ? (
        <div className="rounded-md border border-status-error/30 bg-status-error/10 p-3 text-xs text-status-error">
          {t('loadError')}
        </div>
      ) : diffResult.added === 0 && diffResult.removed === 0 ? (
        <div className="rounded-md border border-border-subtle bg-surface px-4 py-6 text-center text-xs text-text-secondary">
          {t('identical')}
        </div>
      ) : viewMode === 'inline' ? (
        <div className="min-h-0 flex-1 overflow-auto rounded-md border border-border-subtle bg-surface font-mono text-xs tabular-nums">
          {diffResult.lines.map((line, idx) => (
            <div
              key={idx}
              className={cn(
                'flex items-start border-b border-border-subtle/40 last:border-b-0',
                line.kind === 'added' && 'bg-status-success/10 text-status-success',
                line.kind === 'removed' && 'bg-status-error/10 text-status-error',
                line.kind === 'equal' && 'text-text-primary',
              )}
            >
              <span className="w-9 shrink-0 select-none border-r border-border-subtle/50 px-1.5 py-0.5 text-right text-[11px] text-text-secondary">
                {line.leftLineNumber ?? ''}
              </span>
              <span className="w-9 shrink-0 select-none border-r border-border-subtle/50 px-1.5 py-0.5 text-right text-[11px] text-text-secondary">
                {line.rightLineNumber ?? ''}
              </span>
              <span className="w-5 shrink-0 select-none px-1 py-0.5 text-center font-semibold">
                {line.kind === 'added' ? '+' : line.kind === 'removed' ? '-' : ' '}
              </span>
              <pre className="min-w-0 flex-1 px-2 py-0.5 whitespace-pre-wrap break-all">
                {line.text || ' '}
              </pre>
            </div>
          ))}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto rounded-md border border-border-subtle bg-surface font-mono text-xs tabular-nums">
          <div className="grid min-w-[640px] grid-cols-2 divide-x divide-border-subtle">
            {sideBySideRows.map((row, idx) => (
              <React.Fragment key={idx}>
                <div
                  className={cn(
                    'flex items-start border-b border-border-subtle/40',
                    row.left?.kind === 'removed' && 'bg-status-error/10 text-status-error',
                    !row.left && 'bg-canvas/40',
                  )}
                >
                  <span className="w-9 shrink-0 select-none border-r border-border-subtle/50 px-1.5 py-0.5 text-right text-[11px] text-text-secondary">
                    {row.left?.leftLineNumber ?? ''}
                  </span>
                  <pre className="min-w-0 flex-1 px-2 py-0.5 whitespace-pre-wrap break-all">
                    {row.left ? row.left.text || ' ' : ' '}
                  </pre>
                </div>

                <div
                  className={cn(
                    'flex items-start border-b border-border-subtle/40',
                    row.right?.kind === 'added' && 'bg-status-success/10 text-status-success',
                    !row.right && 'bg-canvas/40',
                  )}
                >
                  <span className="w-9 shrink-0 select-none border-r border-border-subtle/50 px-1.5 py-0.5 text-right text-[11px] text-text-secondary">
                    {row.right?.rightLineNumber ?? ''}
                  </span>
                  <pre className="min-w-0 flex-1 px-2 py-0.5 whitespace-pre-wrap break-all">
                    {row.right ? row.right.text || ' ' : ' '}
                  </pre>
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
