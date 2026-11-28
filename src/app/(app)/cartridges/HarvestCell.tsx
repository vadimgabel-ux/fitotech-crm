'use client';

import { useId, useRef, useState, useTransition } from 'react';
import { saveCartridgeHarvestGrams } from '../admin/cartridges/actions';

// Inline-editable harvest grams. Empty input clears the field. Non-negative
// numbers only (decimals via either "." or ","). Autosaves on blur with the
// same indicator pattern as NotesCell: a visible border at rest, a label, a
// 44 px target, and the save result announced in an aria-live region instead
// of a 10 px glyph that vanishes after 1.5 s.
export function HarvestCell({
  cartridgeId,
  initial,
  label = 'Harvest (g)',
  showLabel = false,
}: {
  cartridgeId: string;
  initial: number | null;
  label?: string;
  showLabel?: boolean;
}) {
  const [value, setValue] = useState(initial == null ? '' : String(initial));
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const lastSavedRef = useRef<string>(initial == null ? '' : String(initial));
  const id = useId();

  const save = () => {
    const trimmed = value.trim();
    if (trimmed === lastSavedRef.current.trim()) return;
    setStatus('saving');
    setErrMsg(null);
    startTransition(async () => {
      try {
        await saveCartridgeHarvestGrams(cartridgeId, trimmed);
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
      <div className="flex items-center gap-1.5">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          placeholder="0"
          aria-describedby={`${id}-status`}
          aria-invalid={status === 'error' || undefined}
          className={
            'h-11 w-24 rounded-lg border bg-white px-3 text-[15px] font-semibold tabular-nums text-gray-900 placeholder:text-gray-500 focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 ' +
            (status === 'error' ? 'border-red-500' : 'border-gray-300')
          }
        />
        <span aria-hidden="true" className="text-sm text-gray-600">
          g
        </span>
      </div>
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
