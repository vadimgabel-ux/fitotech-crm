'use client';

import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { cn } from '@/lib/cn';
import { VOCAB_MAX, normaliseVocab, type EditableField } from '@/lib/contact-fields';
import { contactRoleLabel, contactSourceShort } from '@/lib/office';
import { updateContactField } from './actions';

// Edit in place, one field at a time.
//
//   click / Enter on the value  → it becomes an input
//   Enter or leaving the input   → saves; the new value is on screen at once
//   Escape                       → puts the old value back, saves nothing
//   the server says no           → the old value comes back and the reason is
//                                  written under it, in words, until the next try
//
// Text fields are a button at rest with a visible border (nothing hover-only,
// §4) that turns into an input. Role and source are a real <select> at rest —
// the browser's own picker, which is the right thing on a phone — whose last
// option is "New …", which swaps in a text box. The stored key is normalised
// by the server (src/lib/contact-fields.ts); the label here is derived from it.

type Option = { value: string; label: string };

type Props = {
  id: string; // the contact
  field: EditableField;
  value: string | null; // what the server last said
  label: string; // "Company" — for aria and the phone's visible label
  placeholder?: string; // shown, greyed, when empty
  options?: Option[]; // choice fields only
  newLabel?: string; // choice fields: "New role"
  type?: 'text' | 'email' | 'tel';
  inputMode?: 'text' | 'email' | 'tel';
  autoComplete?: string;
  /** Phone cards: the label is visible above, and the control is full width. */
  stacked?: boolean;
  /** Extra classes for the control (the table sets widths through the cell). */
  className?: string;
  /** How a stored key reads on screen (functions cannot cross from the server). */
  labelKind?: 'role' | 'source';
};

const NEW = '\u0001new'; // a control character, which checkVocab refuses in a real key

// Always visible, never hover-only (§4): a dashed rule under the value at rest on
// the desk, a full box on the phone where the control stands alone on its row,
// and a solid brand-coloured box while it is being edited.
const box =
  'w-full min-h-11 bg-transparent text-left text-[15px] text-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500';
const rest =
  'rounded-none border-0 border-b border-dashed border-neutral-400 px-1 aria-[invalid=true]:border-red-600 md:focus-visible:rounded';
const restStacked = 'rounded-lg border border-neutral-300 bg-white px-3';
const editBox = 'rounded-lg border border-brand-500 bg-white px-2.5';

export function InlineField(props: Props) {
  const { id, field, value, label, placeholder, stacked, className } = props;
  const display =
    props.labelKind === 'source'
      ? contactSourceShort
      : props.labelKind === 'role'
        ? (v: string) => contactRoleLabel(v) ?? v
        : undefined;
  const uid = useId();
  const choice = props.options !== undefined;

  // `shown` is what the screen says; `value` is what the server last confirmed.
  // They differ only between a save starting and the server answering.
  const [shown, setShown] = useState<string | null>(value);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [adding, setAdding] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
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
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    } else if (refocus.current) {
      refocus.current = false;
      (buttonRef.current ?? selectRef.current)?.focus();
    }
  }, [editing, adding]);

  useEffect(() => {
    if (status !== 'saved') return;
    const t = window.setTimeout(() => setStatus('idle'), 2200);
    return () => window.clearTimeout(t);
  }, [status]);

  function save(raw: string) {
    const previous = shown;
    // Compare what would be stored, not what was typed: re-typing "Chef" over
    // "chef" is not a change.
    const same = choice
      ? normaliseVocab(raw) === normaliseVocab(previous)
      : raw.trim() === (previous ?? '').trim();
    if (same) {
      setEditing(false);
      setAdding(false);
      return;
    }
    const optimistic = choice ? normaliseVocab(raw) : raw.trim() || null;
    setShown(optimistic);
    const mine = ++seq.current;
    setStatus('saving');
    setError(null);
    setEditing(false);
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

  function begin() {
    settled.current = false;
    setError(null);
    if (status === 'error') setStatus('idle');
    setDraft(shown ?? '');
    setEditing(true);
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
      setEditing(false);
      setAdding(false);
      setDraft('');
    }
  }

  function onBlur() {
    if (settled.current) return;
    settled.current = true;
    // Leaving an empty "new role" box is a change of mind, not a request to clear.
    if (adding && !draft.trim()) {
      setEditing(false);
      setAdding(false);
      return;
    }
    save(draft);
  }

  const saving = status === 'saving';
  const status_ = (
    <>
      {/* A polite, visible-and-audible account of what happened. */}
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
    </>
  );

  const inputId = `${uid}-in`;
  const labelEl = (
    <label
      htmlFor={inputId}
      className={stacked ? 'mb-1.5 block text-sm font-medium text-neutral-700' : 'sr-only'}
    >
      {adding ? props.newLabel ?? label : label}
    </label>
  );

  let control: React.ReactNode;

  if (editing) {
    control = (
      <>
        {labelEl}
        <input
          id={inputId}
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={onBlur}
          type={adding ? 'text' : (props.type ?? 'text')}
          inputMode={adding ? 'text' : props.inputMode}
          autoComplete={adding ? 'off' : props.autoComplete}
          autoCapitalize={field === 'email' ? 'none' : undefined}
          spellCheck={false}
          maxLength={adding ? VOCAB_MAX : field === 'name' ? 200 : undefined}
          placeholder={adding ? props.newLabel : placeholder}
          enterKeyHint="done"
          className={cn(box, editBox, className)}
        />
        {adding && (
          <span className="mt-0.5 block text-xs text-neutral-500">
            Enter to add, Escape to cancel
          </span>
        )}
      </>
    );
  } else if (choice) {
    const opts = props.options!.slice();
    if (shown && !opts.some((o) => o.value === shown)) {
      opts.push({ value: shown, label: display ? display(shown) : shown });
    }
    control = (
      <>
        {labelEl}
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
              setEditing(true);
            } else {
              save(e.target.value);
            }
          }}
          className={cn(
            box,
            stacked ? restStacked : rest,
            'appearance-none pr-6',
            className,
          )}
        >
          <option value="">Not recorded</option>
          {opts.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
          <option value={NEW}>{`+ ${props.newLabel ?? 'New…'}`}</option>
        </select>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-xs text-neutral-600"
        >
          ▾
        </span>
      </>
    );
  } else {
    const text = shown ? (display ? display(shown) : shown) : null;
    control = (
      <>
        {stacked && (
          <span id={`${uid}-lab`} className="mb-1.5 block text-sm font-medium text-neutral-700">
            {label}
          </span>
        )}
        <button
          ref={buttonRef}
          type="button"
          onClick={begin}
          aria-busy={saving || undefined}
          aria-labelledby={stacked ? `${uid}-lab ${uid}-val` : undefined}
          aria-label={stacked ? undefined : `${label}: ${text ?? 'empty'}. Edit`}
          title={text ?? undefined}
          className={cn(box, stacked ? restStacked : rest, 'block truncate', className)}
        >
          <span id={`${uid}-val`} className={cn('block truncate', !text && 'text-neutral-500')}>
            {text ?? placeholder ?? `Add ${label.toLowerCase()}`}
          </span>
        </button>
      </>
    );
  }

  return (
    <div className="relative min-w-0">
      {control}
      {status_}
    </div>
  );
}
