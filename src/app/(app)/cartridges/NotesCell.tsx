'use client';

import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { saveCartridgeNotes } from '../admin/cartridges/actions';

// Inline-editable notes cell. Replaces the per-row "Edit →" → form-page
// detour that was the previous workflow. Saves on blur with a brief debounce;
// "Saving…" / "Saved" announces in an aria-live region that the write landed,
// and an error stays on screen until the next attempt.
//
// Multi-line textarea auto-grows up to ~6 rows so typing a paragraph isn't
// cramped into a single line. Empty input clears the field on the server.
//
// The field carries a visible border at rest (it used to be
// border-transparent, revealed on :hover — which never happens on a phone, so
// on touch it was an invisible editable field), a label, and a 44 px minimum
// height for a gloved thumb. (ui-guidelines §4, §7)
export function NotesCell({
  cartridgeId,
  initial,
  label = 'Notes',
  showLabel = false,
}: {
  cartridgeId: string;
  initial: string | null;
  label?: string;
  showLabel?: boolean;
}) {
  const [value, setValue] = useState(initial ?? '');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const lastSavedRef = useRef<string>(initial ?? '');
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const id = useId();

  // Auto-resize textarea to content (1–6 rows), never below the 44 px floor.
  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    const max = 6 * 20; // ~6 rows at line-height 20
    ta.style.height = Math.max(Math.min(ta.scrollHeight, max), 44) + 'px';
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
        setTimeout(() => setStatus((s) => (s === 'saved' ? 'idle' : s)), 2500);
      } catch (e) {
        setStatus('error');
        setErrMsg(e instanceof Error ? e.message : 'Could not save. Check your connection and try again.');
      }
    });
  };

  return (
    <div>
      <label htmlFor={id} className={showLabel ? 'block text-sm font-medium text-neutral-700 mb-1.5' : 'sr-only'}>
        {label}
      </label>
      <textarea
        id={id}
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
        placeholder="Add notes"
        aria-describedby={`${id}-status`}
        aria-invalid={status === 'error' || undefined}
        className={
          'w-full min-h-11 resize-none rounded-lg border bg-white px-3 py-2 text-sm text-gray-800 placeholder:text-gray-500 focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 ' +
          (status === 'error' ? 'border-red-500' : 'border-gray-300')
        }
      />
      <p
        id={`${id}-status`}
        aria-live="polite"
        className={
          'mt-1 text-xs font-medium min-h-[1rem] ' +
          (status === 'error' ? 'text-red-700' : status === 'saved' ? 'text-brand-700' : 'text-gray-500')
        }
      >
        {status === 'saving'
          ? 'Saving…'
          : status === 'saved'
          ? 'Saved'
          : status === 'error'
          ? errMsg ?? 'Could not save.'
          : ''}
      </p>
    </div>
  );
}
