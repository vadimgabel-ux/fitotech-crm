'use client';

import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { cn } from '@/lib/cn';
import { VOCAB_MAX, normaliseVocab, type EditableField } from '@/lib/contact-fields';
import { contactRoleLabel, contactSourceShort } from '@/lib/office';
import { updateContactField } from './actions';

// Edit in place — Role and From only. Everything else about a person is edited
// inside the contact card.
//
//   pick a value in the select   → saves; the new value is on screen at once
//   pick "+ New …"               → a text box; Enter adds, Escape cancels
//   the server says no           → the old value comes back and the reason is
//                                  written under it, in words, until the next try
//
// The control is a real <select> at rest (the browser's own picker, which is
// the right thing on a phone). Its dashed rule is the editing affordance, and
// this is the only place in the list that has one. The stored key is
// normalised by the server (src/lib/contact-fields.ts); the label here is
// derived from it.

type Option = { value: string; label: string };

type Props = {
  id: string; // the contact
  field: EditableField; // 'role' | 'source'
  value: string | null; // what the server last said
  label: string; // "Role" — for aria
  options: Option[];
  newLabel: string; // "New role"
  /** How a stored key reads on screen (functions cannot cross from the server). */
  labelKind: 'role' | 'source';
  /** `cell`: a dashed underline in the desktop table. `chip`: a 44 px pill on a phone card, filling its grid cell. */
  variant?: 'cell' | 'chip';
};

const NEW = '\u0001new'; // a control character, which checkVocab refuses in a real key

const box =
  'min-h-11 bg-transparent text-left text-neutral-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500';
const cell =
  'w-full rounded-none border-0 border-b border-dashed border-neutral-400 px-1 text-xs aria-[invalid=true]:border-red-600 md:focus-visible:rounded';
const chip =
  'w-full rounded-full border border-dashed border-neutral-400 bg-white pl-3 pr-8 text-sm aria-[invalid=true]:border-red-600';
const editBox = 'rounded-lg border border-brand-500 bg-white px-2.5 text-[15px] text-neutral-900';

export function InlineField({ id, field, value, label, options, newLabel, labelKind, variant = 'cell' }: Props) {
  const display =
    labelKind === 'source' ? contactSourceShort : (v: string) => contactRoleLabel(v) ?? v;
  const uid = useId();

  // `shown` is what the screen says; `value` is what the server last confirmed.
  // They differ only between a save starting and the server answering.
  const [shown, setShown] = useState<string | null>(value);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const inputRef = useRef<HTMLInputElement>(null);
  const selectRef = useRef<HTMLSelectElement>(null);
  const settled = useRef(false); // Enter/Escape already decided; ignore the blur that follows
  const refocus = useRef(false);
  const seq = useRef(0); // only the newest save may write to the screen

  // The server list can change under us (another edit, a reload): follow it,
  // unless a save of ours is still in flight.
  useEffect(() => {
    if (status !== 'saving') setShown(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    if (adding) {
      inputRef.current?.focus();
    } else if (refocus.current) {
      refocus.current = false;
      selectRef.current?.focus();
    }
  }, [adding]);

  useEffect(() => {
    if (status !== 'saved') return;
    const t = window.setTimeout(() => setStatus('idle'), 2200);
    return () => window.clearTimeout(t);
  }, [status]);

  function save(raw: string) {
    const previous = shown;
    // Compare what would be stored, not what was typed: re-typing "Chef" over
    // "chef" is not a change.
    if (normaliseVocab(raw) === normaliseVocab(previous)) {
      setAdding(false);
      return;
    }
    setShown(normaliseVocab(raw));
    const mine = ++seq.current;
    setStatus('saving');
    setError(null);
    setAdding(false);
    startTransition(async () => {
      try {
        const res = await updateContactField(id, field, raw);
        if (mine !== seq.current) return;
        if (res.ok) {
          setShown(res.value);
          setStatus('saved');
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

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      settled.current = true;
      refocus.current = true;
      save(draft);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      settled.current = true;
      refocus.current = true;
      setAdding(false);
      setDraft('');
    }
  }

  function onBlur() {
    if (settled.current) return;
    settled.current = true;
    // Leaving an empty "new …" box is a change of mind, not a request to clear.
    if (!draft.trim()) {
      setAdding(false);
      return;
    }
    save(draft);
  }

  const saving = status === 'saving';
  const inputId = `${uid}-in`;
  const isChip = variant === 'chip';

  const opts = options.slice();
  if (shown && !opts.some((o) => o.value === shown)) {
    opts.push({ value: shown, label: display(shown) });
  }

  return (
    <div className={'relative min-w-0'}>
      <label htmlFor={inputId} className="sr-only">
        {adding ? newLabel : label}
      </label>
      {adding ? (
        <>
          <input
            id={inputId}
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            onBlur={onBlur}
            type="text"
            inputMode="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={VOCAB_MAX}
            placeholder={newLabel}
            enterKeyHint="done"
            className={cn(box, editBox, 'w-full')}
          />
          <span className="mt-0.5 block text-xs text-neutral-600">Enter to add, Escape to cancel</span>
        </>
      ) : (
        <>
          <select
            id={inputId}
            ref={selectRef}
            value={shown ?? ''}
            aria-busy={saving || undefined}
            aria-invalid={status === 'error' || undefined}
            onChange={(e) => {
              if (e.target.value === NEW) {
                settled.current = false;
                setDraft('');
                setAdding(true);
              } else {
                save(e.target.value);
              }
            }}
            className={cn(box, isChip ? chip : cell, 'appearance-none truncate', !isChip && 'pr-5')}
          >
            <option value="">Not recorded</option>
            {opts.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
            <option value={NEW}>{`+ ${newLabel}`}</option>
          </select>
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute top-1/2 -translate-y-1/2 text-xs text-neutral-600',
              isChip ? 'right-3' : 'right-1',
            )}
          >
            ▾
          </span>
        </>
      )}
      {/* A polite, audible account of what happened. */}
      <span aria-live="polite" className="sr-only">
        {saving ? `Saving ${label}` : status === 'saved' ? `${label} saved` : ''}
      </span>
      {/* Over the corner of the control, not under it: the row must not jump
          when a save starts or ends. */}
      {(status === 'saved' || saving) && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute right-1 top-0 -translate-y-1/2 rounded bg-white px-1 text-xs font-medium ring-1',
            saving ? 'text-neutral-600 ring-neutral-200' : 'text-brand-800 ring-brand-200',
          )}
        >
          {saving ? 'Saving…' : 'Saved'}
        </span>
      )}
      {status === 'error' && error && (
        <span role="alert" className="mt-0.5 block text-xs font-medium text-red-700">
          {error}
        </span>
      )}
    </div>
  );
}
