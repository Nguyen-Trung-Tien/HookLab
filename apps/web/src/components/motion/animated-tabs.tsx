'use client';

import * as React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { HOOKLAB_MOTION_PRESETS } from '@/components/motion/presets';
import { cn } from '@/lib/utils';

export interface AnimatedTabOption<T extends string> {
  value: T;
  label: React.ReactNode;
  badge?: React.ReactNode;
}

export interface AnimatedTabsProps<T extends string> {
  tabs: readonly AnimatedTabOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  layoutId?: string;
  className?: string;
  ariaLabel?: string;
}

/**
 * Accessible horizontal tab bar with a shared `layoutId` underline indicator.
 */
export function AnimatedTabs<T extends string>({
  tabs,
  value,
  onValueChange,
  layoutId = HOOKLAB_MOTION_PRESETS.tabIndicator.layoutId,
  className,
  ariaLabel,
}: AnimatedTabsProps<T>) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn('flex items-center gap-1 border-b border-border-subtle px-4', className)}
    >
      {tabs.map((tab) => {
        const isActive = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onValueChange(tab.value)}
            className={cn(
              'relative flex h-10 items-center gap-1.5 px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-primary',
              isActive ? 'text-text-primary' : 'text-text-secondary hover:text-text-primary',
            )}
          >
            <span>{tab.label}</span>
            {tab.badge}
            {isActive ? (
              prefersReducedMotion ? (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-accent-primary" />
              ) : (
                <motion.span
                  layoutId={layoutId}
                  transition={HOOKLAB_MOTION_PRESETS.tabIndicator.transition}
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-accent-primary"
                />
              )
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
