'use client';

import { useFormStatus } from 'react-dom';
import { cn } from '@/lib/cn';
import { toggleOfficeTaskDone } from './actions';

// The one control on a task row, and the one the owner presses most: a 44×44
// box at the left edge of the row, where a right thumb lands without looking.
//
// It is a form submit rather than an optimistic client toggle on purpose. A
// tick is cheap to wait for, and while it is in flight the box shows a spinner
// ring and goes disabled — so the "did that register?" second tap, which on a
// bad connection is how a task gets ticked and unticked again, cannot happen.
function Box({ done, title }: { done: boolean; title: string }) {
  const { pending } = useFormStatus();
  return (
    <>
      <button
        type="submit"
        disabled={pending}
        aria-label={done ? `Reopen “${title}”` : `Mark “${title}” done`}
        className={cn(
          'inline-flex shrink-0 items-center justify-center w-11 h-11 rounded-lg',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-inset',
          'disabled:cursor-not-allowed active:bg-neutral-100',
          pending && 'opacity-70',
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'inline-flex items-center justify-center w-6 h-6 rounded-md border-2 motion-safe:transition-colors',
            done
              ? 'bg-brand-700 border-brand-700 text-white'
              : 'bg-white border-neutral-400 text-transparent',
            pending && 'motion-safe:animate-pulse',
          )}
        >
          <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 10.5l4 4 8-9" />
          </svg>
        </span>
      </button>
      <p aria-live="polite" className="sr-only">
        {pending ? (done ? 'Reopening…' : 'Marking done…') : ''}
      </p>
    </>
  );
}

export function ToggleDoneButton({
  id,
  done,
  title,
}: {
  id: string;
  done: boolean;
  title: string;
}) {
  return (
    <form action={toggleOfficeTaskDone} className="shrink-0 self-start">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="done" value={done ? '0' : '1'} />
      <Box done={done} title={title} />
    </form>
  );
}
