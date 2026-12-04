'use client';

import * as React from 'react';
import { AlertTriangle, CheckCircle2, History, Lock, Play, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  hasPermission,
  HttpMethodSchema,
  PERMISSION_ACTIONS,
  type ReplayLogDto,
  ReplayRequestSchema,
} from '@hooklab/shared';
import { JsonEditor, JsonViewer } from '@/components/shared/json-viewer';
import { MethodBadge } from '@/components/shared/method-badge';
import { RelativeTime } from '@/components/shared/relative-time';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useRequestDetailQuery } from '@/features/inspector/hooks/use-requests';
import {
  useExecuteReplayMutation,
  useRequestReplaysQuery,
} from '@/features/replay/hooks/use-replays';
import { ApiClientError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/ui-store';

const METHOD_OPTIONS = HttpMethodSchema.options;

function parseHeadersRecord(raw: string): Record<string, string> | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return {};
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return null;
    }
    const record: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      const lower = key.toLowerCase();
      if (lower === 'host' || lower === 'content-length') continue;
      record[key] = typeof value === 'string' ? value : JSON.stringify(value);
    }
    return record;
  } catch {
    return null;
  }
}

export function ReplayDrawer() {
  const t = useTranslations('replay');
  const tErrors = useTranslations('errors');

  const demoRole = useUiStore((state) => state.demoRole);
  const selectedRequestId = useUiStore((state) => state.selectedRequestId);
  const isReplayDrawerOpen = useUiStore((state) => state.isReplayDrawerOpen);
  const setReplayDrawerOpen = useUiStore((state) => state.setReplayDrawerOpen);

  const canReplay = hasPermission(demoRole, PERMISSION_ACTIONS.REPLAY_EXECUTE);

  const detailQuery = useRequestDetailQuery(isReplayDrawerOpen ? selectedRequestId : null);
  const replaysQuery = useRequestReplaysQuery(selectedRequestId, isReplayDrawerOpen);
  const executeMutation = useExecuteReplayMutation(selectedRequestId);

  const [targetUrl, setTargetUrl] = React.useState('https://httpbin.org/post');
  const [method, setMethod] = React.useState<string>('POST');
  const [headersText, setHeadersText] = React.useState('{}');
  const [bodyText, setBodyText] = React.useState('');
  const [formError, setFormError] = React.useState<string | null>(null);
  const [latestResult, setLatestResult] = React.useState<ReplayLogDto | null>(null);
  const [expandedLogId, setExpandedLogId] = React.useState<string | null>(null);

  // Sync form fields from selected request when drawer opens
  React.useEffect(() => {
    if (!isReplayDrawerOpen || !detailQuery.data) return;
    const detail = detailQuery.data;
    setMethod(detail.method);
    const filteredHeaders: Record<string, string> = {};
    for (const [key, value] of Object.entries(detail.headers)) {
      const lower = key.toLowerCase();
      if (lower === 'host' || lower === 'content-length') continue;
      filteredHeaders[key] = value;
    }
    setHeadersText(JSON.stringify(filteredHeaders, null, 2));
    if (detail.bodyJson !== null && detail.bodyJson !== undefined) {
      setBodyText(JSON.stringify(detail.bodyJson, null, 2));
    } else {
      setBodyText(detail.bodyRaw ?? '');
    }
    setFormError(null);
    setLatestResult(null);
  }, [detailQuery.data, isReplayDrawerOpen]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canReplay || !selectedRequestId) return;
    setFormError(null);
    setLatestResult(null);

    const parsedHeaders = parseHeadersRecord(headersText);
    if (!parsedHeaders) {
      setFormError(t('invalidHeadersJson'));
      return;
    }

    const candidate = {
      targetUrl: targetUrl.trim(),
      method,
      headers: parsedHeaders,
      body: bodyText.length > 0 ? bodyText : null,
    };

    const parsed = ReplayRequestSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormError(t('invalidUrl'));
      return;
    }

    try {
      const result = await executeMutation.mutateAsync(parsed.data);
      setLatestResult(result);
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.code === 'SSRF_BLOCKED') {
          setFormError(`${tErrors('SSRF_BLOCKED')} (${error.message})`);
        } else if (error.code === 'REPLAY_TARGET_ERROR') {
          setFormError(`${tErrors('REPLAY_TARGET_ERROR')} (${error.message})`);
        } else if (error.code === 'RATE_LIMIT_EXCEEDED') {
          setFormError(tErrors('RATE_LIMIT_EXCEEDED'));
        } else if (error.code === 'FORBIDDEN') {
          setFormError(tErrors('FORBIDDEN'));
        } else if (error.code === 'VALIDATION_ERROR') {
          setFormError(tErrors('VALIDATION_ERROR'));
        } else {
          setFormError(error.message || tErrors('INTERNAL_ERROR'));
        }
      } else {
        setFormError(tErrors('INTERNAL_ERROR'));
      }
    }
  };

  const history = replaysQuery.data ?? [];

  return (
    <Sheet open={isReplayDrawerOpen} onOpenChange={setReplayDrawerOpen}>
      <SheetContent
        side="right"
        className="flex h-full w-full max-w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-xl"
      >
        <SheetHeader className="shrink-0 border-b border-border-subtle px-5 py-3.5">
          <div className="flex items-center gap-2 pr-6">
            <Play className="h-4 w-4 text-accent-primary" />
            <SheetTitle>{t('title')}</SheetTitle>
            {selectedRequestId ? (
              <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-text-secondary">
                {selectedRequestId.slice(0, 8)}
              </span>
            ) : null}
          </div>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {!canReplay ? (
            <div className="flex items-center gap-2 rounded-md border border-border-subtle bg-canvas px-3 py-2.5 text-xs text-text-secondary">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>{t('viewerNotice')}</span>
            </div>
          ) : null}

          {/* Replay Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <label htmlFor="replay-target-url" className="text-xs font-medium text-text-primary">
                {t('fields.targetUrl')}
              </label>
              <div className="flex items-center gap-2">
                <Select value={method} onValueChange={setMethod} disabled={!canReplay}>
                  <SelectTrigger className="w-28 shrink-0 font-mono text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {METHOD_OPTIONS.map((m) => (
                      <SelectItem key={m} value={m} className="font-mono text-xs">
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  id="replay-target-url"
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  placeholder="https://api.example.com/webhooks"
                  disabled={!canReplay}
                  className="font-mono"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-text-primary">{t('fields.headers')}</span>
              <JsonEditor
                value={headersText}
                onChange={setHeadersText}
                mode="json"
                readOnly={!canReplay}
                className="h-32 min-h-[128px]"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-text-primary">{t('fields.body')}</span>
              <JsonEditor
                value={bodyText}
                onChange={setBodyText}
                mode="json"
                readOnly={!canReplay}
                className="h-36 min-h-[144px]"
              />
            </div>

            {formError ? (
              <div className="flex items-start gap-2 rounded-md border border-status-error/40 bg-status-error/10 px-3 py-2.5 text-xs text-status-error">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="break-words">{formError}</span>
              </div>
            ) : null}

            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={!canReplay || executeMutation.isPending || !selectedRequestId}
                className="gap-1.5"
              >
                <Play className="h-3.5 w-3.5" />
                {executeMutation.isPending ? t('sending') : t('send')}
              </Button>
            </div>
          </form>

          {/* Latest Result */}
          {latestResult ? (
            <div className="space-y-2 rounded-md border border-border-subtle bg-canvas p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {latestResult.status === 'SUCCESS' ? (
                    <CheckCircle2 className="h-4 w-4 text-status-success" />
                  ) : (
                    <XCircle className="h-4 w-4 text-status-error" />
                  )}
                  <span className="text-xs font-semibold text-text-primary">{t('latestResult')}</span>
                  {latestResult.responseStatus !== null ? (
                    <StatusBadge status={latestResult.responseStatus} />
                  ) : null}
                </div>

                <div className="flex items-center gap-3 font-mono text-[11px] text-text-secondary tabular-nums">
                  {latestResult.durationMs !== null ? (
                    <span>
                      {t('metrics.latency')}: {latestResult.durationMs}ms
                    </span>
                  ) : null}
                  <span>
                    {t('metrics.attempts')}: {latestResult.attemptCount}
                  </span>
                </div>
              </div>

              {latestResult.errorMessage ? (
                <p className="rounded bg-status-error/10 px-2.5 py-1.5 font-mono text-[11px] text-status-error">
                  {latestResult.errorMessage}
                </p>
              ) : null}

              {latestResult.responseBody ? (
                <JsonViewer
                  value={latestResult.responseBody}
                  mode="raw"
                  className="h-28 min-h-[112px]"
                />
              ) : null}
            </div>
          ) : null}

          {/* Replay History */}
          <div className="space-y-2.5 border-t border-border-subtle pt-4">
            <div className="flex items-center gap-2">
              <History className="h-3.5 w-3.5 text-text-secondary" />
              <h3 className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
                {t('historyTitle')}
              </h3>
              {history.length > 0 ? (
                <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-text-secondary tabular-nums">
                  {history.length}
                </span>
              ) : null}
            </div>

            {replaysQuery.isLoading ? (
              <div className="space-y-2">
                <div className="h-14 animate-pulse rounded-md bg-canvas" />
                <div className="h-14 animate-pulse rounded-md bg-canvas" />
              </div>
            ) : history.length === 0 ? (
              <p className="rounded-md border border-border-subtle bg-canvas px-3 py-3 text-xs text-text-secondary">
                {t('historyEmpty')}
              </p>
            ) : (
              <div className="space-y-2">
                {history.map((log) => {
                  const isExpanded = expandedLogId === log.id;
                  return (
                    <div
                      key={log.id}
                      className="rounded-md border border-border-subtle bg-canvas p-2.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                        className="flex w-full items-center justify-between gap-2 text-left"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <MethodBadge method={log.requestMethod} />
                          <span className="truncate font-mono text-[11px] text-text-primary">
                            {log.targetUrl}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {log.responseStatus !== null ? (
                            <StatusBadge status={log.responseStatus} />
                          ) : (
                            <span
                              className={cn(
                                'rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                                log.status === 'FAILED'
                                  ? 'bg-status-error/15 text-status-error'
                                  : 'bg-elevated text-text-secondary',
                              )}
                            >
                              {log.status}
                            </span>
                          )}
                        </div>
                      </button>

                      <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-text-secondary tabular-nums">
                        <div className="flex items-center gap-2">
                          <span>
                            {log.durationMs !== null ? `${log.durationMs}ms` : '—'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {t('metrics.attempts')}: {log.attemptCount}
                          </span>
                        </div>
                        <RelativeTime isoDate={log.createdAt} />
                      </div>

                      {log.errorMessage ? (
                        <p className="mt-1.5 rounded bg-status-error/10 px-2 py-1 font-mono text-[11px] text-status-error">
                          {log.errorMessage}
                        </p>
                      ) : null}

                      {isExpanded && log.responseBody ? (
                        <div className="mt-2">
                          <JsonViewer
                            value={log.responseBody}
                            mode="raw"
                            className="h-24 min-h-[96px]"
                          />
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
