'use client';

import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/Button';
import { cancelOrder } from './actions';

function ConfirmButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="danger" disabled={pending} className="w-full sm:w-auto">
      {pending ? 'Cancelling…' : 'Yes, cancel this order'}
    </Button>
  );
}

// Cancelling is the destructive action on this screen, so it is a two-step:
// the first tap only reveals what will happen. An inline panel rather than a
// native confirm() dialog — it reads properly on a phone and stays reachable
// by tap and by keyboard.
export function CancelOrderPanel({ orderRef }: { orderRef: string }) {
  const [armed, setArmed] = useState(false);

  if (!armed) {
    return (
      <Button variant="secondary" onClick={() => setArmed(true)} className="w-full sm:w-auto">
        Cancel order
      </Button>
    );
  }

  return (
    <form
      action={cancelOrder}
      className="w-full rounded-xl border border-red-200 bg-red-50/60 p-4 space-y-3"
    >
      <input type="hidden" name="ref" value={orderRef} />
      <p className="text-sm text-red-900">
        Cancel <span className="font-semibold">{orderRef}</span>? The order stays in the records
        with a <span className="font-semibold">Cancelled</span> status. It does not refund anything
        in Revolut and does not e-mail the customer — do both yourself if the money was taken.
      </p>
      <div className="flex flex-col sm:flex-row gap-2">
        <ConfirmButton />
        <Button type="button" variant="secondary" onClick={() => setArmed(false)} className="w-full sm:w-auto">
          Keep the order
        </Button>
      </div>
    </form>
  );
}
