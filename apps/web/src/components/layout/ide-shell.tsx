'use client';

import { useTranslations } from 'next-intl';
import { Topbar } from '@/components/layout/topbar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function IdeShell() {
  const t = useTranslations('ide');

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-canvas text-text-primary">
      <Topbar />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar */}
        <aside className="hidden w-60 shrink-0 flex-col border-r border-border-subtle bg-surface lg:flex">
          <div className="flex h-10 items-center border-b border-border-subtle px-3">
            <h2 className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
              {t('sidebar.title')}
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto p-3 text-xs text-text-secondary">
            {t('sidebar.placeholder')}
          </div>
        </aside>

        {/* Middle Live Stream */}
        <section className="flex w-full shrink-0 flex-col border-r border-border-subtle bg-canvas lg:w-80">
          <div className="flex h-10 items-center border-b border-border-subtle px-3">
            <h2 className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
              {t('stream.title')}
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto p-3 text-xs text-text-secondary">
            {t('stream.placeholder')}
          </div>
        </section>

        {/* Right Inspector */}
        <main className="hidden min-w-0 flex-1 flex-col bg-canvas md:flex">
          <div className="flex h-10 items-center justify-between border-b border-border-subtle px-4">
            <h2 className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
              {t('inspector.title')}
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <Tabs defaultValue="body" className="w-full">
              <TabsList>
                <TabsTrigger value="body">{t('inspector.tabs.body')}</TabsTrigger>
                <TabsTrigger value="headers">{t('inspector.tabs.headers')}</TabsTrigger>
                <TabsTrigger value="query">{t('inspector.tabs.query')}</TabsTrigger>
              </TabsList>
              <TabsContent value="body" className="pt-3 text-xs text-text-secondary">
                {t('inspector.placeholder')}
              </TabsContent>
              <TabsContent value="headers" className="pt-3 text-xs text-text-secondary">
                {t('inspector.placeholder')}
              </TabsContent>
              <TabsContent value="query" className="pt-3 text-xs text-text-secondary">
                {t('inspector.placeholder')}
              </TabsContent>
            </Tabs>
          </div>
        </main>
      </div>
    </div>
  );
}
