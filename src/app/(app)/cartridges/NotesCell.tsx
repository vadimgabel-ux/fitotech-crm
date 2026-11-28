'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { saveCartridgeNotes } from '../admin/cartridges/actions';

// Inline-editable notes cell. Replaces the per-row "Edit →" → form-page
// detour that was the previous workflow. Saves on blur with a brief debounce;
// "Saving…" / "✓ Saved" indicator confirms the write landed.
//
// Multi-line textarea auto-grows up to ~6 rows so typing a paragraph isn't
// cramped into a single line. Empty input clears the field on the server.
export function NotesCell({
  cartridgeId,
  initial,
}: {
  cartridgeId: string;
  initial: string | null;
}) {
  const [value, setValue] = useState(initial ?? '');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const lastSavedRef = useRef<string>(initial ?? '');
  const taRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-resize textarea to content (1–6 rows).
  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    const max = 6 * 20; // ~6 rows at line-height 20
    ta.style.height = Math.min(ta.scrollHeight, max) + 'px';
  }, [value]);

  const save = () => {
    const trimmed = value.trim();
    if (trimmed === lastSavedRef.current.trim()) return;
    setStatus('saving');
    setErrMsg(null);
    startTransition(async () => {
      try {
        await saveCartridgeNotes(cartridgeId, trimmed);
        lastSavedRef.current = trimmed;
        setStatus('saved');
        setTimeout(() => setStatus((s) => (s === 'saved' ? 'idle' : s)), 1500);
      } catch (e) {
        setStatus('error');
        setErrMsg(e instanceof Error ? e.message : 'Save failed');
      }
    });
  };

  return (
    <div className="relative">
      <textarea
        ref={taRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          // Ctrl/Cmd+Enter saves & blurs immediately (otherwise blur fires
          // when the user clicks elsewhere — sufficient for most paths).
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.currentTarget.blur();
          }
        }}
        rows={1}
        placeholder="— add notes →"
        className="w-full resize-none rounded border border-transparent bg-transparent px-2 py-1 text-sm text-gray-700 placeholder-gray-300 hover:border-gray-200 focus:border-brand-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-200"
      />
      {status !== 'idle' && (
        <span
          className={
            'pointer-events-none absolute -bottom-4 right-1 text-[10px] font-medium ' +
            (status === 'saving' ? 'text-gray-400'
              : status === 'saved' ? 'text-emerald-600'
              : 'text-rose-600')
          }
          title={errMsg ?? undefined}
        >
          {status === 'saving' ? 'Saving…' : status === 'saved' ? '✓ Saved' : '⚠ ' + (errMsg ?? 'Error')}
        </span>
      )}
    </div>
  );
}
