'use client';

import * as React from 'react';

export interface KeyboardShortcutsOptions {
  enabled?: boolean;
  onNextRequest?: () => void;
  onPrevRequest?: () => void;
  onOpenReplay?: () => void;
  onFocusSearch?: () => void;
  onEscape?: () => void;
}

/**
 * Returns true if keyboard focus is inside an input, textarea, select,
 * contentEditable element, or CodeMirror 6 editor.
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tagName = target.tagName;
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }
  if (target.isContentEditable || target.closest('.cm-editor') !== null) {
    return true;
  }
  return false;
}

/**
 * Global Dev Tool keyboard shortcuts:
 * - J / ArrowDown: next request
 * - K / ArrowUp: previous request
 * - R: open Replay Drawer
 * - /: focus search input
 * - Esc: close active Drawer/Modal
 */
export function useKeyboardShortcuts({
  enabled = true,
  onNextRequest,
  onPrevRequest,
  onOpenReplay,
  onFocusSearch,
  onEscape,
}: KeyboardShortcutsOptions): void {
  const callbacksRef = React.useRef({
    onNextRequest,
    onPrevRequest,
    onOpenReplay,
    onFocusSearch,
    onEscape,
  });
  callbacksRef.current = {
    onNextRequest,
    onPrevRequest,
    onOpenReplay,
    onFocusSearch,
    onEscape,
  };

  React.useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        callbacksRef.current.onEscape?.();
        return;
      }

      if (isEditableTarget(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      switch (event.key) {
        case 'j':
        case 'J':
        case 'ArrowDown': {
          if (callbacksRef.current.onNextRequest) {
            event.preventDefault();
            callbacksRef.current.onNextRequest();
          }
          break;
        }
        case 'k':
        case 'K':
        case 'ArrowUp': {
          if (callbacksRef.current.onPrevRequest) {
            event.preventDefault();
            callbacksRef.current.onPrevRequest();
          }
          break;
        }
        case 'r':
        case 'R': {
          if (callbacksRef.current.onOpenReplay) {
            event.preventDefault();
            callbacksRef.current.onOpenReplay();
          }
          break;
        }
        case '/': {
          if (callbacksRef.current.onFocusSearch) {
            event.preventDefault();
            callbacksRef.current.onFocusSearch();
          }
          break;
        }
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled]);
}
