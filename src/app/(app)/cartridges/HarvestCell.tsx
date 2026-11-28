'use client';

import { useRef, useState, useTransition } from 'react';
import { saveCartridgeHarvestGrams } from '../admin/cartridges/actions';

// Inline-editable harvest grams. Empty input clears the field. Non-negative
// numbers only (decimals via either "." or ","). Autosaves on blur with the
// same indicator pattern as NotesCell.
export function HarvestCell({
  cartridgeId,
  initial,
}: {
  cartridgeId: string;
  initial: number | null;
}) {
  const [value, setValue] = useState(initial == null ? '' : String(initial));
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const lastSavedRef = useRef<string>(initial == null ? '' : String(initial));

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
        setTimeout(() => setStatus((s) => (s === 'saved' ? 'idle' : s)), 1500);
      } catch (e) {
        setStatus('error');
        setErrMsg(e instanceof Error ? e.message : 'Save failed');
      }
    });
  };

  return (
    <div className="relative inline-block">
      <input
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
        placeholder="—"
        className="w-20 rounded border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-gray-800 placeholder-gray-300 hover:border-gray-200 focus:border-brand-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-200"
      />
      <span className="text-xs text-gray-500 ml-1">g</span>
      {status !== 'idle' && (
        <span
          className={
            'pointer-events-none absolute -bottom-4 left-1 text-[10px] font-medium ' +
            (status === 'saving' ? 'text-gray-400'
              : status === 'saved' ? 'text-emerald-600'
              : 'text-rose-600')
          }
          title={errMsg ?? undefined}
        >
          {status === 'saving' ? 'Saving…' : status === 'saved' ? '✓' : '⚠ ' + (errMsg ?? 'Error')}
        </span>
      )}
    </div>
  );
}
