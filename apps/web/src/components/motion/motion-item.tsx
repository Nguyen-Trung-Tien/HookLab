'use client';

import * as React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { HOOKLAB_MOTION_PRESETS } from '@/components/motion/presets';
import { cn } from '@/lib/utils';

export interface MotionItemProps {
  children: React.ReactNode;
  isNew?: boolean;
  className?: string;
}

/**
 * Reusable motion wrapper for stream list items.
 * Slides down gently on SSE arrival and flashes an accent highlight for 600ms,
 * while respecting `prefers-reduced-motion`.
 */
export function MotionItem({ children, isNew = false, className }: MotionItemProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion || !isNew) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={HOOKLAB_MOTION_PRESETS.streamItemEnter.initial}
      animate={HOOKLAB_MOTION_PRESETS.streamItemEnter.animate}
      transition={HOOKLAB_MOTION_PRESETS.streamItemEnter.transition}
      className={cn('relative', className)}
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        initial={HOOKLAB_MOTION_PRESETS.streamItemFlash.initial}
        animate={HOOKLAB_MOTION_PRESETS.streamItemFlash.animate}
        transition={HOOKLAB_MOTION_PRESETS.streamItemFlash.transition}
      />
      {children}
    </motion.div>
  );
}
