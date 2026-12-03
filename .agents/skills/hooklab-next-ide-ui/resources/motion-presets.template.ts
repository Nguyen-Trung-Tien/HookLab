// Template chuẩn cho apps/web/src/components/motion/presets.ts
export const HOOKLAB_MOTION_PRESETS = {
  streamItemEnter: {
    initial: { opacity: 0, y: -8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] },
  },
  tabIndicator: {
    layoutId: 'inspector-tab-indicator',
    transition: { type: 'spring', stiffness: 420, damping: 32 },
  },
  drawerSlide: {
    initial: { x: '100%' },
    animate: { x: 0 },
    exit: { x: '100%' },
    transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
  },
} as const;
