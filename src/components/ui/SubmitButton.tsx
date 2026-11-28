'use client';

import { useFormStatus } from 'react-dom';
import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './Button';

// The submit button for any form that sends, saves or charges something.
//
// It is `disabled` while the action is in flight and its label becomes the
// present participle ("Sending…"), per ui-guidelines §6. That is the only
// thing standing between a slow van connection and a second e-mail to the
// same customer: a disabled button cannot be tapped again, and because
// useFormStatus() reads the state of the enclosing form, this holds for plain
// server-action forms with no client state of their own.
export function SubmitButton({
  children,
  pendingLabel,
  variant = 'primary',
  size = 'md',
  className,
  disabled,
  formAction,
  name,
  value,
  announce = true,
}: {
  children: ReactNode;
  pendingLabel: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  disabled?: boolean;
  formAction?: string;
  name?: string;
  value?: string;
  announce?: boolean;
}) {
  const { pending } = useFormStatus();
  // `pending` is only true from the next render on, so two taps in the same
  // tick would both submit. This latch swallows the second one immediately and
  // reopens either when the submit has been seen through or, if the submit
  // never started (failed browser validation), after a second.
  const firedRef = useRef(false);
  const sawPending = useRef(false);
  useEffect(() => {
    if (pending) {
      sawPending.current = true;
    } else if (sawPending.current) {
      sawPending.current = false;
      firedRef.current = false;
    }
  }, [pending]);

  return (
    <>
      <Button
        type="submit"
        variant={variant}
        size={size}
        className={className}
        disabled={pending || disabled}
        formAction={formAction}
        name={name}
        value={value}
        onClick={(e) => {
          if (firedRef.current) {
            e.preventDefault();
            return;
          }
          firedRef.current = true;
          window.setTimeout(() => {
            if (!sawPending.current) firedRef.current = false;
          }, 1000);
        }}
      >
        {pending ? pendingLabel : children}
      </Button>
      {announce && (
        <p aria-live="polite" className="sr-only">
          {pending ? pendingLabel : ''}
        </p>
      )}
    </>
  );
}
