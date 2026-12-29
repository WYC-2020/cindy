import { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import type { Editor } from '@tiptap/core';
import type { ReactNode } from 'react';
import { appendMentionChip } from './mentionChipInsertion';

interface ComposerEditorBridgeValue {
  editorRef: React.MutableRefObject<Editor | null>;
  insertFileMention: (relPath: string, name: string) => void;
}

const ComposerEditorContext = createContext<ComposerEditorBridgeValue | null>(null);

export function ComposerEditorProvider({ children }: { children: ReactNode }): ReactNode {
  const editorRef = useRef<Editor | null>(null);

  const insertFileMention = useCallback((relPath: string, name: string) => {
    const editor = editorRef.current;
    if (!editor || editor.isDestroyed) return;
    appendMentionChip(
      editor,
      { kind: 'file', label: name, path: relPath },
      {},
    );
  }, []);

  const value: ComposerEditorBridgeValue = { editorRef, insertFileMention };

  return <ComposerEditorContext.Provider value={value}>{children}</ComposerEditorContext.Provider>;
}

export function useRegisterEditor(editor: Editor | null): void {
  const ctx = useContext(ComposerEditorContext);
  useEffect(() => {
    if (!ctx) return;
    ctx.editorRef.current = editor;
    return () => {
      if (ctx.editorRef.current === editor) {
        ctx.editorRef.current = null;
      }
    };
  }, [ctx, editor]);
}

export function useComposerEditorBridge(): ComposerEditorBridgeValue | null {
  return useContext(ComposerEditorContext);
}
