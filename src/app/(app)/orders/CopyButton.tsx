'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

// Copy a block of text (a postal address, a tracking number) to the clipboard.
// Tap-, click- and keyboard-reachable, and it says "Copied" in place rather
// than relying on a tooltip that a touch device can never show.
export function CopyButton({
  text,
  label = 'Copy',
  srLabel,
  className,
}: {
  text: string;
  label?: string;
  srLabel?: string;
  className?: string;
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  async function copy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        // Safari without a secure context / older iOS: fall back to a hidden textarea.
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (!ok) throw new Error('copy rejected');
      }
      setState('copied');
    } catch {
      setState('failed');
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 2000);
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={srLabel ?? label}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-full border text-sm font-medium transition-colors',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
        state === 'copied'
          ? 'border-brand-300 bg-brand-50 text-brand-800'
          : state === 'failed'
            ? 'border-red-300 bg-red-50 text-red-700'
            : 'border-neutral-300 bg-white text-neutral-700 hover:border-brand-400 hover:text-brand-700 active:bg-neutral-50',
        className,
      )}
    >
      <span aria-hidden="true">{state === 'copied' ? '✓' : state === 'failed' ? '!' : '⧉'}</span>
      <span aria-live="polite">
        {state === 'copied' ? 'Copied' : state === 'failed' ? 'Press ⌘C' : label}
      </span>
    </button>
  );
}
