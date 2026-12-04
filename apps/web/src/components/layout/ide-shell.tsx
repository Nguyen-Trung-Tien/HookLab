'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { hasPermission, PERMISSION_ACTIONS } from '@hooklab/shared';
import { Topbar } from '@/components/layout/topbar';
import { PaneErrorBoundary } from '@/components/shared/pane-error-boundary';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { EndpointSidebar } from '@/features/endpoints/components/endpoint-sidebar';
import { LiveStreamPane } from '@/features/inspector/components/live-stream-pane';
import { RequestInspectorPane } from '@/features/inspector/components/request-inspector-pane';
import { useSSEStream } from '@/features/inspector/hooks/use-sse-stream';
import { MockRulesPane } from '@/features/mock-rules/components/mock-rules-pane';
import { ReplayDrawer } from '@/features/replay/components/replay-drawer';
import { useKeyboardShortcuts } from '@/hooks/use-keyboard-shortcuts';
import { cn } from '@/lib/utils';
import { type RightPaneMode, useUiStore } from '@/stores/ui-store';

function RightPaneContent() {
  const t = useTranslations('ide.rightPane');
  const rightPaneMode = useUiStore((state) => state.rightPaneMode);
  const setRightPaneMode = useUiStore((state) => state.setRightPaneMode);

  const modes: { value: RightPaneMode; label: string }[] = [
    { value: 'inspector', label: t('inspector') },
    { value: 'mock-rules', label: t('mockRules') },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-border-subtle bg-surface/60 px-3">
        {modes.map((mode) => {
          const active = rightPaneMode === mode.value;
          return (
            <button
              key={mode.value}
              type="button"
              onClick={() => setRightPaneMode(mode.value)}
              className={cn(
                'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-primary',
                active
                  ? 'bg-elevated text-text-primary'
                  : 'text-text-secondary hover:bg-surface hover:text-text-primary',
              )}
            >
              {mode.label}
            </button>
          );
        })}
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {rightPaneMode === 'mock-rules' ? <MockRulesPane /> : <RequestInspectorPane />}
      </div>
    </div>
  );
}

export function IdeShell() {
  const t = useTranslations('ide');

  const demoRole = useUiStore((state) => state.demoRole);
  const selectedEndpointId = useUiStore((state) => state.selectedEndpointId);
  const selectedRequestId = useUiStore((state) => state.selectedRequestId);
  const isSidebarOpen = useUiStore((state) => state.isSidebarOpen);
  const setSidebarOpen = useUiStore((state) => state.setSidebarOpen);
  const isInspectorOpen = useUiStore((state) => state.isInspectorOpen);
  const setInspectorOpen = useUiStore((state) => state.setInspectorOpen);
  const isReplayDrawerOpen = useUiStore((state) => state.isReplayDrawerOpen);
  const setReplayDrawerOpen = useUiStore((state) => state.setReplayDrawerOpen);
  const activeInspectorTab = useUiStore((state) => state.activeInspectorTab);
  const setActiveInspectorTab = useUiStore((state) => state.setActiveInspectorTab);

  const { freshRequestIds } = useSSEStream(selectedEndpointId);
  const canReplay = hasPermission(demoRole, PERMISSION_ACTIONS.REPLAY_EXECUTE);

  useKeyboardShortcuts({
    onOpenReplay: () => {
      if (selectedRequestId && canReplay) {
        setReplayDrawerOpen(true);
      }
    },
    onEscape: () => {
      if (isReplayDrawerOpen) {
        setReplayDrawerOpen(false);
        return;
      }
      if (activeInspectorTab === 'diff') {
        setActiveInspectorTab('overview');
      }
      setSidebarOpen(false);
      setInspectorOpen(false);
    },
  });

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-canvas text-text-primary">
      <Topbar />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Left Sidebar */}
        <aside className="hidden w-60 shrink-0 flex-col border-r border-border-subtle bg-surface lg:flex">
          <PaneErrorBoundary paneLabel={t('sidebar.title')}>
            <EndpointSidebar />
          </PaneErrorBoundary>
        </aside>

        {/* Middle Live Stream */}
        <section className="flex w-full shrink-0 flex-col border-r border-border-subtle bg-canvas md:w-80 xl:w-96">
          <PaneErrorBoundary paneLabel={t('stream.title')} resetKey={selectedEndpointId}>
            <LiveStreamPane
              freshRequestIds={freshRequestIds}
              onRequestSelect={() => {
                if (typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches) {
                  setInspectorOpen(true);
                }
              }}
            />
          </PaneErrorBoundary>
        </section>

        {/* Desktop/Tablet Right Inspector / Mock Rules */}
        <main className="hidden min-w-0 flex-1 flex-col bg-canvas md:flex">
          <PaneErrorBoundary
            paneLabel={t('inspector.title')}
            resetKey={`${selectedEndpointId ?? ''}:${selectedRequestId ?? ''}`}
          >
            <RightPaneContent />
          </PaneErrorBoundary>
        </main>
      </div>

      {/* Mobile Left Sidebar Drawer */}
      <Sheet open={isSidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent
          side="left"
          overlayClassName="lg:hidden"
          className="w-72 p-0 lg:hidden"
        >
          <SheetTitle className="sr-only">{t('sidebar.title')}</SheetTitle>
          <PaneErrorBoundary paneLabel={t('sidebar.title')}>
            <EndpointSidebar onSelectEndpoint={() => setSidebarOpen(false)} />
          </PaneErrorBoundary>
        </SheetContent>
      </Sheet>

      {/* Mobile Right Inspector Drawer */}
      <Sheet open={isInspectorOpen} onOpenChange={setInspectorOpen}>
        <SheetContent
          side="right"
          overlayClassName="md:hidden"
          className="w-full max-w-full p-0 sm:max-w-lg md:hidden"
        >
          <SheetTitle className="sr-only">{t('inspector.title')}</SheetTitle>
          <PaneErrorBoundary
            paneLabel={t('inspector.title')}
            resetKey={`${selectedEndpointId ?? ''}:${selectedRequestId ?? ''}`}
          >
            <RightPaneContent />
          </PaneErrorBoundary>
        </SheetContent>
      </Sheet>

      {/* Replay Drawer */}
      <ReplayDrawer />
    </div>
  );
}
