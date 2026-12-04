'use client';

import * as React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

interface ErrorBoundaryInnerProps {
  paneLabel: string;
  resetKey?: string | null;
  title: string;
  description: string;
  retryLabel: string;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

class ErrorBoundaryInner extends React.Component<ErrorBoundaryInnerProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || null,
    };
  }

  public override componentDidUpdate(prevProps: ErrorBoundaryInnerProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: null });
    }
  }

  public override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[PaneErrorBoundary:${this.props.paneLabel}]`, error, info.componentStack);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: null });
  };

  public override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-3 bg-canvas p-6 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-status-error/30 bg-status-error/10">
            <AlertTriangle className="h-5 w-5 text-status-error" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold text-text-primary">
              {this.props.title} ({this.props.paneLabel})
            </p>
            <p className="max-w-xs text-[11px] text-text-secondary">{this.props.description}</p>
            {this.state.errorMessage ? (
              <p className="mx-auto mt-1 max-w-xs truncate rounded border border-border-subtle bg-surface px-2 py-1 font-mono text-[10px] text-status-error">
                {this.state.errorMessage}
              </p>
            ) : null}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={this.handleReset}
            className="h-7 gap-1.5 border-border-subtle bg-surface text-xs"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{this.props.retryLabel}</span>
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}

export interface PaneErrorBoundaryProps {
  paneLabel: string;
  resetKey?: string | null;
  children: React.ReactNode;
}

export function PaneErrorBoundary({ paneLabel, resetKey, children }: PaneErrorBoundaryProps) {
  const t = useTranslations('errorBoundary');

  return (
    <ErrorBoundaryInner
      paneLabel={paneLabel}
      resetKey={resetKey}
      title={t('title')}
      description={t('description')}
      retryLabel={t('retry')}
    >
      {children}
    </ErrorBoundaryInner>
  );
}
