'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { ConfirmSubmitButton } from '@/components/ui/ConfirmDialog';
import { attachOrderClient, detachOrderClient } from './actions';

export type ClientOption = { id: string; name: string; email: string | null; city: string | null };

// The manual override for the automatic e-mail match. Someone buys from a work
// address one week and a home address the next, so the match will sometimes be
// the wrong person — and only a human looking at both records can tell.
//
// The picker starts closed: on a 390 px screen a 400-option select above the
// order's own numbers is noise on every visit, and the automatic match is right
// most of the time.
export function OrderClientPanel({
  orderRef,
  clients,
  current,
}: {
  orderRef: string;
  clients: ClientOption[];
  current: { id: string; name: string } | null;
}) {
  const [open, setOpen] = useState(false);

  const describe = (c: ClientOption) =>
    [c.name, c.email || c.city].filter(Boolean).join(' · ');

  return (
    <div className="mt-4 flex flex-col sm:flex-row sm:flex-wrap gap-2">
      {!open ? (
        <>
          <Button variant="secondary" onClick={() => setOpen(true)} className="w-full sm:w-auto">
            {current ? 'Change client' : 'Attach to a client'}
          </Button>
          {current && (
            <form action={detachOrderClient} className="contents">
              <input type="hidden" name="ref" value={orderRef} />
              <ConfirmSubmitButton
                className="w-full sm:w-auto"
                title={`Detach ${orderRef} from ${current.name}?`}
                consequence={
                  <>
                    The order stays exactly as it is, but it stops counting towards{' '}
                    <strong className="font-semibold">{current.name}</strong>&apos;s lifetime
                    totals and disappears from their order list. Nothing is deleted, and you can
                    attach it to anybody again afterwards.
                  </>
                }
                confirmLabel="Detach order"
                cancelLabel="Keep it linked"
                pendingLabel="Detaching…"
              >
                Detach
              </ConfirmSubmitButton>
            </form>
          )}
        </>
      ) : clients.length === 0 ? (
        <p className="text-sm text-neutral-600 max-w-prose">
          There are no clients to choose from yet. Create one on the clients page first, then come
          back and attach this order to them.
        </p>
      ) : (
        <form
          action={attachOrderClient}
          className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-3"
        >
          <input type="hidden" name="ref" value={orderRef} />
          <div>
            <Label htmlFor="attach-client">Client for this order</Label>
            <Select id="attach-client" name="clientId" defaultValue={current?.id ?? ''} required>
              <option value="" disabled>
                Choose a client…
              </option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {describe(c)}
                </option>
              ))}
            </Select>
            <p className="mt-1.5 text-sm text-neutral-600 max-w-prose">
              This only moves the order. The client&apos;s own name, address and VAT number are
              left alone — their invoicing address is not the courier&apos;s.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <SubmitButton pendingLabel="Saving…" className="w-full sm:w-auto">
              {current ? 'Save new client' : 'Attach order'}
            </SubmitButton>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
