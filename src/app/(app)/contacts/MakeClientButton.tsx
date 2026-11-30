'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { cn } from '@/lib/cn';
import { makeClientFromContact } from './actions';

// "add buttons to convert a lead into a client".
//
// One tap, and afterwards the row reads as converted with a link to the
// client — which is the whole point: the question "is this person a customer
// yet" is answered in the list and not by opening two screens.
//
// It is idempotent on purpose (src/lib/order-client.ts does the matching): a
// second tap, or a tap on somebody who already bought through the webshop,
// links the client that exists instead of minting a second one. So there is
// nothing to confirm and nothing to undo.

type Props = {
  id: string;
  name: string;
  clientId: string | null;
  variant?: 'cell' | 'chip';
};

export function MakeClientButton({ id, name, clientId, variant = 'cell' }: Props) {
  const [linked, setLinked] = useState<string | null>(clientId);
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const fired = useRef(false);

  useEffect(() => {
    if (status !== 'saving') setLinked(clientId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  function go() {
    if (fired.current) return;
    fired.current = true;
    setStatus('saving');
    setError(null);
    startTransition(async () => {
      try {
        const res = await makeClientFromContact(id);
        if (res.ok) {
          setLinked(res.clientId);
          setStatus('idle');
        } else {
          setError(res.error);
          setStatus('error');
        }
      } catch {
        setError('Not saved: no answer from the server. Try again.');
        setStatus('error');
      } finally {
        fired.current = false;
      }
    });
  }

  if (linked) {
    return (
      <Link
        href={`/clients/${linked}/edit`}
        className={cn(
          'inline-flex min-h-11 max-w-full items-center rounded text-xs font-medium text-brand-700 underline decoration-brand-300 underline-offset-4 hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
          variant === 'chip' && 'text-sm',
        )}
      >
        <span className="truncate">Client&nbsp;→</span>
        <span className="sr-only">: open the client record for {name}</span>
      </Link>
    );
  }

  return (
    <div className="min-w-0">
      <button
        type="button"
        onClick={go}
        disabled={status === 'saving'}
        className={cn(
          'inline-flex min-h-11 max-w-full items-center justify-center rounded-full border border-neutral-200 bg-white px-3 text-xs font-semibold text-neutral-700',
          'hover:border-brand-400 hover:text-brand-700 disabled:cursor-not-allowed disabled:text-neutral-500',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
          variant === 'chip' && 'text-sm',
        )}
      >
        <span className="truncate">{status === 'saving' ? 'Making…' : 'Make a client'}</span>
        <span className="sr-only"> out of {name}</span>
      </button>
      <span aria-live="polite" className="sr-only">
        {status === 'saving' ? `Making a client out of ${name}` : ''}
      </span>
      {status === 'error' && error && (
        <span role="alert" className="mt-0.5 block text-xs font-medium text-red-700">
          {error}
        </span>
      )}
    </div>
  );
}
