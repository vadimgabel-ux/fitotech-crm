'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from './Button';
import { cn } from '@/lib/cn';

// ─────────────────────────────────────────────────────────────────────────────
// One confirmation dialog for every destructive or irreversible action in the
// app, replacing native confirm() — which renders tiny at the top of iOS
// Safari, cannot put a number in bold, and cannot be read in daylight.
//
// Three rules it enforces by construction (ui-guidelines §8):
//   • the consequence is stated in numbers before the question,
//   • the confirm control names the verb and the object ("Delete batch"),
//   • the *cancel* control is the one focused when the dialog opens.
//
// And the dialog mechanics of §9: role="dialog" aria-modal, labelled by its
// own title, focus moved in and restored on close, Tab trapped inside, Escape
// closes, a tap outside closes (a confirm dialog holds no unsaved input),
// background scroll locked.
// ─────────────────────────────────────────────────────────────────────────────

type ConfirmVariant = 'danger' | 'primary';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ConfirmDialog({
  open,
  title,
  consequence,
  confirmLabel,
  cancelLabel = 'Keep it',
  variant = 'danger',
  pending = false,
  pendingLabel,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  consequence: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
  pending?: boolean;
  pendingLabel?: string;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const returnToRef = useRef<HTMLElement | null>(null);
  // Two taps 30 ms apart both land on the confirm control before React has
  // re-rendered it away — which is a second e-mail, or a second invoice. The
  // latch closes synchronously on the first tap, so onConfirm can only run
  // once per opening, whatever the connection is doing.
  const firedRef = useRef(false);
  const titleId = useId();
  const bodyId = useId();

  // Focus in on open (on the non-destructive control), focus back on close.
  useEffect(() => {
    if (!open) return;
    firedRef.current = false;
    returnToRef.current = (document.activeElement as HTMLElement) ?? null;
    cancelRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
      returnToRef.current?.focus?.();
    };
  }, [open]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (!pending) onCancel();
        return;
      }
      if (e.key !== 'Tab') return;
      const nodes = Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [],
      ).filter((n) => n.offsetParent !== null);
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    },
    [onCancel, pending],
  );

  if (!open) return null;

  return (
    <div
      // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
      onKeyDown={onKeyDown}
      onClick={() => {
        if (!pending) onCancel();
      }}
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <h2 id={titleId} className="font-display text-lg font-semibold text-gray-900">
          {title}
        </h2>
        <div id={bodyId} className="mt-2 text-sm text-gray-700 leading-relaxed max-w-prose">
          {consequence}
        </div>

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {/* Cancel first in the DOM and in the tab order; the destructive
            control is never the one a stray Return keypress lands on. */}
        <div className="mt-5 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button
            ref={cancelRef}
            type="button"
            variant="secondary"
            size="md"
            onClick={onCancel}
            disabled={pending}
            className="w-full sm:w-auto"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={variant}
            size="md"
            onClick={(e) => {
              if (firedRef.current) return;
              firedRef.current = true;
              // Also disable the live DOM node, so a tap already queued in the
              // browser's event loop finds nothing to press.
              e.currentTarget.disabled = true;
              onConfirm();
            }}
            disabled={pending}
            className="w-full sm:w-auto"
          >
            {pending ? pendingLabel ?? 'Working…' : confirmLabel}
          </Button>
        </div>
        <p aria-live="assertive" className="sr-only">
          {pending ? pendingLabel ?? 'Working…' : ''}
        </p>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// The common case: a <form action={serverAction}> whose submit must be
// confirmed. Drop this in place of the submit button. It sits inside the form,
// so useFormStatus() gives it the real pending flag — which both labels the
// button ("Deleting…") and makes a second submit impossible while the first is
// in flight.
// ─────────────────────────────────────────────────────────────────────────────

export function ConfirmSubmitButton({
  title,
  consequence,
  confirmLabel,
  cancelLabel,
  confirmVariant = 'danger',
  variant = 'secondary',
  size = 'md',
  pendingLabel,
  className,
  children,
  disabled,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & {
  title: string;
  consequence: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: ConfirmVariant;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  pendingLabel?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const sawPending = useRef(false);
  const { pending } = useFormStatus();

  // `pending` only turns true on the next render, so between the confirm tap
  // and that render the trigger would still accept a tap. `submitting` covers
  // exactly that gap, and clears once a pending cycle has been seen through.
  useEffect(() => {
    if (pending) {
      sawPending.current = true;
    } else if (sawPending.current) {
      sawPending.current = false;
      setSubmitting(false);
    }
  }, [pending]);

  const busy = pending || submitting;

  return (
    <>
      <Button
        ref={triggerRef}
        type="button"
        variant={variant}
        size={size}
        className={className}
        disabled={disabled || busy}
        onClick={() => {
          // Don't ask someone to confirm a form that cannot be submitted:
          // show the browser's own field message instead.
          const form = triggerRef.current?.form;
          if (form && !form.checkValidity()) {
            form.reportValidity();
            return;
          }
          setOpen(true);
        }}
        {...rest}
      >
        {busy ? pendingLabel ?? 'Working…' : children}
      </Button>
      <ConfirmDialog
        open={open && !busy}
        title={title}
        consequence={consequence}
        confirmLabel={confirmLabel}
        cancelLabel={cancelLabel}
        variant={confirmVariant}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          setSubmitting(true);
          // requestSubmit() rather than submit(): it fires the submit event, so
          // React runs the server action bound to the form's `action`. It is
          // deferred by a frame so the dialog has finished unmounting first —
          // submitting from inside the click that tears the dialog down leaves
          // React's form status stuck at "pending" after the action resolves.
          const form = triggerRef.current?.form;
          requestAnimationFrame(() => form?.requestSubmit());
          // If the submit never started after all, don't leave the button
          // disabled for the rest of the session.
          window.setTimeout(() => {
            if (!sawPending.current) setSubmitting(false);
          }, 1000);
        }}
      />
    </>
  );
}

// A confirmed action that is not a form submit — the caller owns the work and
// the pending flag (e.g. a fetch or a server action called from an onClick).
export function ConfirmActionButton({
  title,
  consequence,
  confirmLabel,
  cancelLabel,
  confirmVariant = 'danger',
  pending = false,
  pendingLabel,
  error,
  onConfirm,
  triggerClassName,
  children,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & {
  title: string;
  consequence: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: ConfirmVariant;
  pending?: boolean;
  pendingLabel?: string;
  error?: string | null;
  onConfirm: () => void;
  triggerClassName?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={pending}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-full font-semibold min-h-11 px-4 text-sm',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
          'disabled:opacity-60 disabled:cursor-not-allowed',
          triggerClassName,
        )}
        {...rest}
      >
        {pending ? pendingLabel ?? 'Working…' : children}
      </button>
      <ConfirmDialog
        open={open}
        title={title}
        consequence={consequence}
        confirmLabel={confirmLabel}
        cancelLabel={cancelLabel}
        variant={confirmVariant}
        pending={pending}
        pendingLabel={pendingLabel}
        error={error}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          onConfirm();
        }}
      />
    </>
  );
}
