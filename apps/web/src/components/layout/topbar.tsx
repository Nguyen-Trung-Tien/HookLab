'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Menu, Moon, Sun, Webhook } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { WORKSPACE_ROLES, type AuthMeDto, type WorkspaceRole } from '@hooklab/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { apiClient } from '@/lib/api-client';
import { useUiStore } from '@/stores/ui-store';

export function Topbar() {
  const t = useTranslations('topbar');
  const locale = useLocale();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  const demoRole = useUiStore((state) => state.demoRole);
  const setDemoRole = useUiStore((state) => state.setDemoRole);
  const setSidebarOpen = useUiStore((state) => state.setSidebarOpen);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const authMeQuery = useQuery({
    queryKey: ['auth', 'me', demoRole],
    queryFn: () => apiClient<AuthMeDto>('/api/auth/me'),
  });

  const handleRoleChange = (nextRole: string) => {
    if (
      nextRole === WORKSPACE_ROLES.OWNER ||
      nextRole === WORKSPACE_ROLES.EDITOR ||
      nextRole === WORKSPACE_ROLES.VIEWER
    ) {
      setDemoRole(nextRole as WorkspaceRole);
    }
  };

  const handleLanguageToggle = () => {
    const nextLocale = locale === 'vi' ? 'en' : 'vi';
    document.cookie = `NEXT_LOCALE=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
    router.refresh();
  };

  const handleThemeToggle = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-border-subtle bg-surface px-3 sm:px-4">
      <div className="flex items-center gap-2.5 sm:gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setSidebarOpen(true)}
          aria-label={t('openSidebar')}
          className="h-8 w-8 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </Button>

        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-primary/15 text-accent-primary">
            <Webhook className="h-3.5 w-3.5" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-text-primary">HookLab</span>
        </div>

        <span className="hidden text-border-subtle sm:inline">/</span>

        <div className="hidden items-center gap-2 text-xs text-text-secondary sm:flex">
          <span>{t('workspace')}:</span>
          <span className="font-mono text-text-primary">
            {authMeQuery.data?.workspace.slug ?? 'default'}
          </span>
        </div>

        <Badge
          variant={
            authMeQuery.isLoading
              ? 'secondary'
              : authMeQuery.isError
                ? 'destructive'
                : 'success'
          }
          className="ml-1 hidden md:inline-flex"
        >
          <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-current" />
          {authMeQuery.isLoading
            ? t('status.connecting')
            : authMeQuery.isError
              ? t('status.apiOffline')
              : t('status.apiOnline')}
        </Badge>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5">
          <span className="hidden text-xs text-text-secondary sm:inline">{t('roleLabel')}:</span>
          <Select value={demoRole} onValueChange={handleRoleChange}>
            <SelectTrigger className="w-[100px] font-mono sm:w-[104px]" aria-label={t('roleLabel')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={WORKSPACE_ROLES.OWNER}>{t('roles.OWNER')}</SelectItem>
              <SelectItem value={WORKSPACE_ROLES.EDITOR}>{t('roles.EDITOR')}</SelectItem>
              <SelectItem value={WORKSPACE_ROLES.VIEWER}>{t('roles.VIEWER')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              onClick={handleLanguageToggle}
              className="w-10 font-mono uppercase"
              aria-label={t('language')}
            >
              {locale}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('language')}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              onClick={handleThemeToggle}
              aria-label={t('theme.toggle')}
            >
              {mounted && resolvedTheme === 'light' ? (
                <Moon className="h-3.5 w-3.5" />
              ) : (
                <Sun className="h-3.5 w-3.5" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('theme.toggle')}</TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}
