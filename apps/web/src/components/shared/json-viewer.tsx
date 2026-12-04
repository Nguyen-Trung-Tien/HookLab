'use client';

import * as React from 'react';
import { json } from '@codemirror/lang-json';
import { defaultHighlightStyle, foldGutter, syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorState, type Extension } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView, lineNumbers } from '@codemirror/view';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';

const lightThemeExtension: Extension = [
  syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
  EditorView.theme(
    {
      '&': {
        backgroundColor: '#FFFFFF',
        color: '#09090B',
      },
      '.cm-gutters': {
        backgroundColor: '#FAFAFA',
        color: '#71717A',
        borderRight: '1px solid #E4E4E7',
      },
      '.cm-activeLineGutter': {
        backgroundColor: '#F4F4F5',
      },
    },
    { dark: false },
  ),
];

const darkThemeExtension: Extension = [
  oneDark,
  EditorView.theme(
    {
      '&': {
        backgroundColor: '#111114',
      },
      '.cm-gutters': {
        backgroundColor: '#09090B',
        borderRight: '1px solid #27272A',
      },
    },
    { dark: true },
  ),
];

const baseEditorTheme = EditorView.theme({
  '&': {
    fontSize: '12px',
    fontFamily: 'var(--font-mono), ui-monospace, SFMono-Regular, monospace',
    height: '100%',
  },
  '.cm-scroller': {
    overflow: 'auto',
    fontFamily: 'inherit',
    lineHeight: '1.55',
  },
  '.cm-content': {
    padding: '8px 0',
  },
  '&.cm-focused': {
    outline: 'none',
  },
});

export interface JsonViewerProps {
  value: string;
  mode?: 'json' | 'raw';
  wrapLines?: boolean;
  className?: string;
}

interface CodeMirrorSurfaceProps extends JsonViewerProps {
  readOnly: boolean;
  onChange?: (value: string) => void;
}

function CodeMirrorSurface({
  value,
  mode = 'json',
  wrapLines = true,
  readOnly,
  onChange,
  className,
}: CodeMirrorSurfaceProps) {
  const { resolvedTheme } = useTheme();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const viewRef = React.useRef<EditorView | null>(null);
  const themeCompartmentRef = React.useRef(new Compartment());
  const languageCompartmentRef = React.useRef(new Compartment());
  const wrapCompartmentRef = React.useRef(new Compartment());
  const readOnlyCompartmentRef = React.useRef(new Compartment());
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;

  const initialValueRef = React.useRef(value);
  const initialModeRef = React.useRef(mode);
  const initialWrapRef = React.useRef(wrapLines);
  const initialReadOnlyRef = React.useRef(readOnly);
  const initialThemeRef = React.useRef(resolvedTheme);

  React.useEffect(() => {
    if (!containerRef.current) return;

    const isDark = initialThemeRef.current !== 'light';
    const state = EditorState.create({
      doc: initialValueRef.current,
      extensions: [
        readOnlyCompartmentRef.current.of([
          EditorState.readOnly.of(initialReadOnlyRef.current),
          EditorView.editable.of(!initialReadOnlyRef.current),
        ]),
        lineNumbers(),
        foldGutter(),
        baseEditorTheme,
        themeCompartmentRef.current.of(isDark ? darkThemeExtension : lightThemeExtension),
        languageCompartmentRef.current.of(initialModeRef.current === 'json' ? json() : []),
        wrapCompartmentRef.current.of(initialWrapRef.current ? EditorView.lineWrapping : []),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && onChangeRef.current) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== value) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: value },
      });
    }
  }, [value]);

  React.useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const isDark = resolvedTheme !== 'light';
    view.dispatch({
      effects: themeCompartmentRef.current.reconfigure(
        isDark ? darkThemeExtension : lightThemeExtension,
      ),
    });
  }, [resolvedTheme]);

  React.useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: languageCompartmentRef.current.reconfigure(mode === 'json' ? json() : []),
    });
  }, [mode]);

  React.useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: wrapCompartmentRef.current.reconfigure(wrapLines ? EditorView.lineWrapping : []),
    });
  }, [wrapLines]);

  React.useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: readOnlyCompartmentRef.current.reconfigure([
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
      ]),
    });
  }, [readOnly]);

  return (
    <div
      ref={containerRef}
      className={cn(
        'min-h-[160px] w-full overflow-hidden rounded-md border border-border-subtle bg-surface',
        !readOnly && 'focus-within:ring-1 focus-within:ring-accent-primary',
        className,
      )}
    />
  );
}

/**
 * Read-only CodeMirror 6 viewer for JSON and raw payloads with Dark/Light theme sync.
 */
export function JsonViewer({
  value,
  mode = 'json',
  wrapLines = true,
  className,
}: JsonViewerProps) {
  return (
    <CodeMirrorSurface
      value={value}
      mode={mode}
      wrapLines={wrapLines}
      readOnly
      className={className}
    />
  );
}

export interface JsonEditorProps extends JsonViewerProps {
  onChange: (value: string) => void;
  readOnly?: boolean;
}

/**
 * Editable CodeMirror 6 editor for JSON and raw payloads (Mock Rules & Replay).
 */
export function JsonEditor({
  value,
  onChange,
  mode = 'json',
  wrapLines = true,
  readOnly = false,
  className,
}: JsonEditorProps) {
  return (
    <CodeMirrorSurface
      value={value}
      onChange={onChange}
      mode={mode}
      wrapLines={wrapLines}
      readOnly={readOnly}
      className={className}
    />
  );
}
