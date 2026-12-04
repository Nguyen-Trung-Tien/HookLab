export const HOOKLAB_MOTION_PRESETS = {
  streamItemEnter: {
    initial: { opacity: 0, y: -8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] },
  },
  streamItemFlash: {
    initial: {
      boxShadow: 'inset 2px 0 0 0 var(--accent-primary)',
      backgroundColor: 'color-mix(in srgb, var(--accent-primary) 12%, transparent)',
    },
    animate: {
      boxShadow: 'inset 2px 0 0 0 transparent',
      backgroundColor: 'transparent',
    },
    transition: { duration: 0.6, ease: 'easeOut' },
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
