'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Topbar } from '@/components/layout/topbar';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { EndpointSidebar } from '@/features/endpoints/components/endpoint-sidebar';
import { LiveStreamPane } from '@/features/inspector/components/live-stream-pane';
import { RequestInspectorPane } from '@/features/inspector/components/request-inspector-pane';
import { useSSEStream } from '@/features/inspector/hooks/use-sse-stream';
import { useUiStore } from '@/stores/ui-store';

export function IdeShell() {
  const t = useTranslations('ide');

  const selectedEndpointId = useUiStore((state) => state.selectedEndpointId);
  const isSidebarOpen = useUiStore((state) => state.isSidebarOpen);
  const setSidebarOpen = useUiStore((state) => state.setSidebarOpen);
  const isInspectorOpen = useUiStore((state) => state.isInspectorOpen);
  const setInspectorOpen = useUiStore((state) => state.setInspectorOpen);

  const { freshRequestIds } = useSSEStream(selectedEndpointId);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
        setInspectorOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setInspectorOpen, setSidebarOpen]);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-canvas text-text-primary">
      <Topbar />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Left Sidebar */}
        <aside className="hidden w-60 shrink-0 flex-col border-r border-border-subtle bg-surface lg:flex">
          <EndpointSidebar />
        </aside>

        {/* Middle Live Stream */}
        <section className="flex w-full shrink-0 flex-col border-r border-border-subtle bg-canvas md:w-80 xl:w-96">
          <LiveStreamPane
            freshRequestIds={freshRequestIds}
            onRequestSelect={() => setInspectorOpen(true)}
          />
        </section>

        {/* Desktop/Tablet Right Inspector */}
        <main className="hidden min-w-0 flex-1 flex-col bg-canvas md:flex">
          <RequestInspectorPane />
        </main>
      </div>

      {/* Mobile Left Sidebar Drawer */}
      <Sheet open={isSidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="w-72 p-0 lg:hidden">
          <SheetTitle className="sr-only">{t('sidebar.title')}</SheetTitle>
          <EndpointSidebar onSelectEndpoint={() => setSidebarOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Mobile Right Inspector Drawer */}
      <Sheet open={isInspectorOpen} onOpenChange={setInspectorOpen}>
        <SheetContent side="right" className="w-full max-w-full p-0 sm:max-w-lg md:hidden">
          <SheetTitle className="sr-only">{t('inspector.title')}</SheetTitle>
          <RequestInspectorPane />
        </SheetContent>
      </Sheet>
    </div>
  );
}
