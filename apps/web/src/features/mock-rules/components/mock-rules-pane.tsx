'use client';

import * as React from 'react';
import { Clock, Lock, Pencil, Plus, ShieldAlert, Trash2, Webhook } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  hasPermission,
  type MockRuleDto,
  PERMISSION_ACTIONS,
} from '@hooklab/shared';
import { MethodBadge } from '@/components/shared/method-badge';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { MockRuleFormDialog } from '@/features/mock-rules/components/mock-rule-form-dialog';
import {
  useDeleteMockRuleMutation,
  useMockRulesQuery,
  useUpdateMockRuleMutation,
} from '@/features/mock-rules/hooks/use-mock-rules';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/ui-store';

export function MockRulesPane() {
  const t = useTranslations('mockRules');
  const demoRole = useUiStore((state) => state.demoRole);
  const selectedEndpointId = useUiStore((state) => state.selectedEndpointId);

  const canWrite = hasPermission(demoRole, PERMISSION_ACTIONS.MOCK_RULE_WRITE);

  const rulesQuery = useMockRulesQuery(selectedEndpointId);
  const updateMutation = useUpdateMockRuleMutation(selectedEndpointId);
  const deleteMutation = useDeleteMockRuleMutation(selectedEndpointId);

  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editingRule, setEditingRule] = React.useState<MockRuleDto | null>(null);

  const rules = rulesQuery.data ?? [];

  const handleOpenCreate = () => {
    if (!canWrite) return;
    setEditingRule(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (rule: MockRuleDto) => {
    if (!canWrite) return;
    setEditingRule(rule);
    setIsFormOpen(true);
  };

  const handleToggleActive = (rule: MockRuleDto) => {
    if (!canWrite) return;
    updateMutation.mutate({
      ruleId: rule.id,
      data: { isActive: !rule.isActive },
    });
  };

  const handleDelete = (ruleId: string) => {
    if (!canWrite) return;
    deleteMutation.mutate(ruleId);
  };

  if (!selectedEndpointId) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
        <Webhook className="h-5 w-5 text-text-secondary/50" />
        <p className="text-xs text-text-secondary">{t('noEndpoint')}</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-canvas">
      <div className="flex shrink-0 items-center justify-between border-b border-border-subtle px-4 py-2.5">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
            {t('title')}
          </h2>
          {rules.length > 0 ? (
            <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-text-secondary tabular-nums">
              {rules.length}
            </span>
          ) : null}
          {!canWrite ? (
            <span className="inline-flex items-center gap-1 rounded border border-border-subtle bg-surface px-1.5 py-0.5 text-[10px] text-text-secondary">
              <Lock className="h-2.5 w-2.5" />
              {t('readOnly')}
            </span>
          ) : null}
        </div>

        {canWrite ? (
          <Button type="button" size="sm" onClick={handleOpenCreate} className="h-7 gap-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" />
            {t('newRule')}
          </Button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {rulesQuery.isLoading ? (
          <div className="space-y-2.5" aria-busy="true">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-md border border-border-subtle bg-surface p-3"
              >
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-8" />
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-4 w-10" />
                </div>
                <Skeleton className="h-3 w-48" />
              </div>
            ))}
          </div>
        ) : rulesQuery.isError ? (
          <div className="flex items-center gap-2 rounded-md border border-status-error/30 bg-status-error/10 p-3 text-xs text-status-error">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{t('loadError')}</span>
          </div>
        ) : rules.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border-subtle bg-surface/40 p-8 text-center">
            <p className="text-xs font-medium text-text-primary">{t('emptyTitle')}</p>
            <p className="max-w-sm text-[11px] text-text-secondary">{t('emptyHint')}</p>
            {canWrite ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleOpenCreate}
                className="h-7 gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('newRule')}
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="space-y-2.5">
            {rules.map((rule) => (
              <div
                key={rule.id}
                className={cn(
                  'rounded-md border border-border-subtle bg-surface p-3 transition-colors',
                  !rule.isActive && 'opacity-65',
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-semibold text-text-secondary tabular-nums">
                        #{rule.priority}
                      </span>
                      <span className="truncate text-xs font-semibold text-text-primary">
                        {rule.name}
                      </span>
                      <StatusBadge status={rule.statusCode} />
                      {rule.delayMs > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded bg-status-warn/15 px-1.5 py-0.5 font-mono text-[10px] text-status-warn tabular-nums">
                          <Clock className="h-2.5 w-2.5" />
                          {rule.delayMs}ms
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-text-secondary">
                      {rule.matchMethod ? (
                        <MethodBadge method={rule.matchMethod} />
                      ) : (
                        <span className="rounded border border-border-subtle px-1.5 py-0.5 text-[10px]">
                          ANY
                        </span>
                      )}
                      <span className="truncate">{rule.matchPath ?? '*'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rule.isActive}
                      aria-label={t('toggleActive')}
                      disabled={!canWrite}
                      onClick={() => handleToggleActive(rule)}
                      className={cn(
                        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-primary disabled:cursor-not-allowed disabled:opacity-50',
                        rule.isActive
                          ? 'border-status-success/50 bg-status-success/80'
                          : 'border-border-subtle bg-elevated',
                      )}
                    >
                      <span
                        className={cn(
                          'inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform',
                          rule.isActive ? 'translate-x-4' : 'translate-x-0.5',
                        )}
                      />
                    </button>

                    {canWrite ? (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenEdit(rule)}
                          aria-label={t('editRule')}
                          className="h-7 w-7 text-text-secondary hover:text-text-primary"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={deleteMutation.isPending}
                          onClick={() => handleDelete(rule.id)}
                          aria-label={t('deleteRule')}
                          className="h-7 w-7 text-text-secondary hover:text-status-error"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedEndpointId ? (
        <MockRuleFormDialog
          endpointId={selectedEndpointId}
          open={isFormOpen}
          onOpenChange={setIsFormOpen}
          editingRule={editingRule}
        />
      ) : null}
    </div>
  );
}
