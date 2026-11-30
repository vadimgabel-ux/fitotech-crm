'use client';

import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { cn } from '@/lib/cn';
import { setContactContacted } from './actions';

// "add buttons … to mark whether we have contacted them — a checkbox would do."
//
// Ticking it stamps the moment; unticking clears it. The box is the whole of
// it: no save button, no dialog, and the row does not move or jump — the state
// changes under the finger and a word appears beside it ("Saving…", then the
// date) in the space already reserved for it.
//
// Pending and failure are both visible, per ui-guidelines §6: a tick that did
// not reach the database comes back off, with the reason in words underneath,
// and stays wrong on screen for nobody.

type Props = {
  id: string;
  name: string;
  contactedAt: Date | string | null;
  /** `cell`: the table column. `chip`: a 44 px pill on a phone card. */
  variant?: 'cell' | 'chip';
};

const fmt = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Luxembourg',
    day: '2-digit',
    month: 'short',
  }).format(new Date(iso));

export function ContactedBox({ id, name, contactedAt, variant = 'cell' }: Props) {
  const asIso = (v: Date | string | null) =>
    v === null ? null : typeof v === 'string' ? v : v.toISOString();

  const [shown, setShown] = useState<string | null>(asIso(contactedAt));
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const seq = useRef(0);
  const uid = useId();

  // Follow the server when it changes under us (another edit, a reload),
  // unless a save of ours is still in flight.
  const serverIso = asIso(contactedAt);
  useEffect(() => {
    if (status !== 'saving') setShown(serverIso);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverIso]);

  function toggle(on: boolean) {
    const previous = shown;
    const mine = ++seq.current;
    setShown(on ? new Date().toISOString() : null);
    setStatus('saving');
    setError(null);
    startTransition(async () => {
      try {
        const res = await setContactContacted(id, on);
        if (mine !== seq.current) return;
        if (res.ok) {
          setShown(res.contactedAt);
          setStatus('idle');
        } else {
          setShown(previous);
          setError(res.error);
          setStatus('error');
        }
      } catch {
        if (mine !== seq.current) return;
        setShown(previous);
        setError('Not saved: no answer from the server. Try again.');
        setStatus('error');
      }
    });
  }

  const ticked = shown !== null;
  const boxId = `${uid}-contacted`;
  const isChip = variant === 'chip';

  return (
    <div className="min-w-0">
      <label
        htmlFor={boxId}
        className={cn(
          'inline-flex min-h-11 min-w-11 cursor-pointer items-center gap-2 rounded px-1',
          isChip && 'rounded-full border border-neutral-200 bg-white px-3',
        )}
      >
        <input
          id={boxId}
          type="checkbox"
          checked={ticked}
          aria-label={ticked ? `${name} has been contacted` : `Mark ${name} as contacted`}
          aria-busy={status === 'saving' || undefined}
          aria-invalid={status === 'error' || undefined}
          onChange={(e) => toggle(e.currentTarget.checked)}
          className="h-6 w-6 shrink-0 rounded border-neutral-400 text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        />
        <span className={cn('truncate text-xs text-neutral-600', isChip && 'text-sm')}>
          {status === 'saving'
            ? 'Saving…'
            : ticked && shown
              ? fmt(shown)
              : isChip
                ? 'Contacted'
                : 'No'}
        </span>
      </label>
      {status === 'error' && error && (
        <span role="alert" className="mt-0.5 block text-xs font-medium text-red-700">
          {error}
        </span>
      )}
    </div>
  );
}
