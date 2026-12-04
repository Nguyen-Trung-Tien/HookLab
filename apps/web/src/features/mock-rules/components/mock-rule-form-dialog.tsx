'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import {
  CreateMockRuleSchema,
  HttpMethodSchema,
  type MockRuleDto,
} from '@hooklab/shared';
import { JsonEditor } from '@/components/shared/json-viewer';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useCreateMockRuleMutation,
  useUpdateMockRuleMutation,
} from '@/features/mock-rules/hooks/use-mock-rules';
import { ApiClientError } from '@/lib/api-client';

const METHOD_OPTIONS = HttpMethodSchema.options;

export interface MockRuleFormDialogProps {
  endpointId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingRule: MockRuleDto | null;
}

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
      record[key] = typeof value === 'string' ? value : JSON.stringify(value);
    }
    return record;
  } catch {
    return null;
  }
}

export function MockRuleFormDialog({
  endpointId,
  open,
  onOpenChange,
  editingRule,
}: MockRuleFormDialogProps) {
  const t = useTranslations('mockRules.form');
  const tErrors = useTranslations('errors');

  const createMutation = useCreateMockRuleMutation(endpointId);
  const updateMutation = useUpdateMockRuleMutation(endpointId);

  const [name, setName] = React.useState('');
  const [priority, setPriority] = React.useState(100);
  const [isActive, setIsActive] = React.useState(true);
  const [matchMethod, setMatchMethod] = React.useState<string>('ANY');
  const [matchPath, setMatchPath] = React.useState('');
  const [statusCode, setStatusCode] = React.useState(200);
  const [delayMs, setDelayMs] = React.useState(0);
  const [responseHeadersText, setResponseHeadersText] = React.useState(
    '{\n  "Content-Type": "application/json"\n}',
  );
  const [responseBody, setResponseBody] = React.useState('{\n  "ok": true\n}');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    if (editingRule) {
      setName(editingRule.name);
      setPriority(editingRule.priority);
      setIsActive(editingRule.isActive);
      setMatchMethod(editingRule.matchMethod ?? 'ANY');
      setMatchPath(editingRule.matchPath ?? '');
      setStatusCode(editingRule.statusCode);
      setDelayMs(editingRule.delayMs);
      setResponseHeadersText(JSON.stringify(editingRule.responseHeaders ?? {}, null, 2));
      setResponseBody(editingRule.responseBody ?? '');
    } else {
      setName('');
      setPriority(100);
      setIsActive(true);
      setMatchMethod('ANY');
      setMatchPath('');
      setStatusCode(200);
      setDelayMs(0);
      setResponseHeadersText('{\n  "Content-Type": "application/json"\n}');
      setResponseBody('{\n  "ok": true\n}');
    }
  }, [editingRule, open]);

  const isPending = createMutation.isPending || updateMutation.isPending;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const parsedHeaders = parseHeadersRecord(responseHeadersText);
    if (!parsedHeaders) {
      setErrorMessage(t('invalidHeadersJson'));
      return;
    }

    const candidate = {
      name: name.trim(),
      priority: Number(priority),
      isActive,
      matchMethod: matchMethod === 'ANY' ? null : matchMethod,
      matchPath: matchPath.trim().length > 0 ? matchPath.trim() : null,
      matchHeaders: editingRule?.matchHeaders ?? {},
      statusCode: Number(statusCode),
      responseHeaders: parsedHeaders,
      responseBody,
      delayMs: Math.min(10000, Math.max(0, Number(delayMs) || 0)),
    };

    const parsed = CreateMockRuleSchema.safeParse(candidate);
    if (!parsed.success) {
      setErrorMessage(t('invalidInput'));
      return;
    }

    try {
      if (editingRule) {
        await updateMutation.mutateAsync({
          ruleId: editingRule.id,
          data: parsed.data,
        });
      } else {
        await createMutation.mutateAsync(parsed.data);
      }
      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.code === 'FORBIDDEN') {
          setErrorMessage(tErrors('FORBIDDEN'));
        } else if (error.code === 'VALIDATION_ERROR') {
          setErrorMessage(tErrors('VALIDATION_ERROR'));
        } else {
          setErrorMessage(error.message || tErrors('INTERNAL_ERROR'));
        }
      } else {
        setErrorMessage(tErrors('INTERNAL_ERROR'));
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editingRule ? t('editTitle') : t('createTitle')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="rule-name" className="text-xs font-medium text-text-primary">
                {t('fields.name')}
              </label>
              <Input
                id="rule-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('placeholders.name')}
                required
                maxLength={120}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="rule-priority" className="text-xs font-medium text-text-primary">
                {t('fields.priority')}
              </label>
              <Input
                id="rule-priority"
                type="number"
                min={0}
                max={9999}
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
                className="font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-text-primary">{t('fields.matchMethod')}</span>
              <Select value={matchMethod} onValueChange={setMatchMethod}>
                <SelectTrigger className="font-mono text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ANY" className="font-mono text-xs">
                    {t('anyMethod')}
                  </SelectItem>
                  {METHOD_OPTIONS.map((method) => (
                    <SelectItem key={method} value={method} className="font-mono text-xs">
                      {method}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="rule-match-path" className="text-xs font-medium text-text-primary">
                {t('fields.matchPath')}
              </label>
              <Input
                id="rule-match-path"
                value={matchPath}
                onChange={(e) => setMatchPath(e.target.value)}
                placeholder={t('placeholders.matchPath')}
                className="font-mono"
                maxLength={255}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label htmlFor="rule-status" className="text-xs font-medium text-text-primary">
                {t('fields.statusCode')}
              </label>
              <Input
                id="rule-status"
                type="number"
                min={100}
                max={599}
                value={statusCode}
                onChange={(e) => setStatusCode(Number(e.target.value))}
                className="font-mono tabular-nums"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <div className="flex items-center justify-between">
                <label htmlFor="rule-delay" className="text-xs font-medium text-text-primary">
                  {t('fields.delayMs')}
                </label>
                <span className="font-mono text-[11px] text-text-secondary tabular-nums">
                  {delayMs} ms
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="range"
                  min={0}
                  max={10000}
                  step={50}
                  value={delayMs}
                  onChange={(e) => setDelayMs(Number(e.target.value))}
                  aria-label={t('fields.delayMs')}
                  className="h-2 flex-1 cursor-pointer accent-accent-primary"
                />
                <Input
                  id="rule-delay"
                  type="number"
                  min={0}
                  max={10000}
                  value={delayMs}
                  onChange={(e) =>
                    setDelayMs(Math.min(10000, Math.max(0, Number(e.target.value) || 0)))
                  }
                  className="w-24 font-mono tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-text-primary">{t('fields.responseHeaders')}</span>
            <JsonEditor
              value={responseHeadersText}
              onChange={setResponseHeadersText}
              mode="json"
              className="h-28 min-h-[112px]"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-text-primary">{t('fields.responseBody')}</span>
            <JsonEditor
              value={responseBody}
              onChange={setResponseBody}
              mode="json"
              className="h-40 min-h-[160px]"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-text-primary">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-border-subtle accent-accent-primary"
            />
            <span>{t('fields.isActive')}</span>
          </label>

          {errorMessage ? (
            <p className="rounded-md border border-status-error/30 bg-status-error/10 px-3 py-2 text-xs text-status-error">
              {errorMessage}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              {t('cancel')}
            </Button>
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? t('saving') : editingRule ? t('saveEdit') : t('submit')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
