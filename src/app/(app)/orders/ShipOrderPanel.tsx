'use client';

import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { markOrderShipped } from './actions';

const CARRIERS = ['POST Luxembourg', 'DPD', 'DHL', 'UPS', 'Hand delivery'];

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-full sm:w-auto">
      {pending ? 'Marking shipped…' : 'Confirm — mark shipped'}
    </Button>
  );
}

// The one primary action on a paid order. Opening the panel is the confirmation
// step: the status change is a one-way door (an order cannot be un-shipped from
// the UI), so it takes a deliberate second tap plus a tracking number.
export function ShipOrderPanel({ orderRef }: { orderRef: string }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)} className="w-full sm:w-auto">
        Mark shipped
      </Button>
    );
  }

  return (
    <form
      action={markOrderShipped}
      className="w-full rounded-xl border border-brand-200 bg-brand-50/50 p-4 space-y-3"
    >
      <input type="hidden" name="ref" value={orderRef} />
      <p className="text-sm text-neutral-700">
        Marking <span className="font-semibold">{orderRef}</span> as shipped. This cannot be undone
        from here.
      </p>
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <Label htmlFor="trackingNumber">Tracking number</Label>
          <Input
            id="trackingNumber"
            name="trackingNumber"
            required
            autoFocus
            autoComplete="off"
            inputMode="text"
            placeholder="e.g. LU123456789"
          />
        </div>
        <div>
          <Label htmlFor="carrier">Carrier</Label>
          <input
            id="carrier"
            name="carrier"
            list="order-carriers"
            autoComplete="off"
            placeholder="POST Luxembourg"
            className="w-full h-11 px-3 rounded-lg border border-neutral-300 bg-white text-[15px] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
          />
          <datalist id="order-carriers">
            {CARRIERS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
        <SubmitButton />
        <Button type="button" variant="secondary" onClick={() => setOpen(false)} className="w-full sm:w-auto">
          Not yet
        </Button>
      </div>
    </form>
  );
}
