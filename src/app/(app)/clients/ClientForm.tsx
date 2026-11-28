'use client';

import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { createClient, updateClient } from './actions';

export type ClientInitial = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  vatNumber: string | null;
  street: string | null;
  city: string | null;
  postalCode: string | null;
  country: string | null;
  notes: string | null;
};

export function ClientForm({ initial }: { initial?: ClientInitial }) {
  const router = useRouter();
  const action = initial ? updateClient.bind(null, initial.id) : createClient;
  const [error, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <Label htmlFor="name">Company name</Label>
        <Input
          id="name"
          name="name"
          defaultValue={initial?.name ?? ''}
          autoFocus={!initial}
          required
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="vatNumber">VAT number</Label>
          <Input
            id="vatNumber"
            name="vatNumber"
            defaultValue={initial?.vatNumber ?? ''}
            placeholder="LU12345678"
            autoCapitalize="characters"
          />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" defaultValue={initial?.email ?? ''} />
        </div>
      </div>

      <div>
        <Label htmlFor="phone">Phone</Label>
        <Input id="phone" name="phone" type="tel" defaultValue={initial?.phone ?? ''} />
      </div>

      <div>
        <Label htmlFor="street">Street</Label>
        <Input id="street" name="street" defaultValue={initial?.street ?? ''} />
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <Label htmlFor="postalCode">Postal code</Label>
          <Input id="postalCode" name="postalCode" defaultValue={initial?.postalCode ?? ''} />
        </div>
        <div className="col-span-2">
          <Label htmlFor="city">City</Label>
          <Input id="city" name="city" defaultValue={initial?.city ?? ''} />
        </div>
      </div>

      <div>
        <Label htmlFor="country">Country</Label>
        <Input id="country" name="country" defaultValue={initial?.country ?? 'Luxembourg'} />
      </div>

      <div>
        <Label htmlFor="notes">Notes</Label>
        <Input id="notes" name="notes" defaultValue={initial?.notes ?? ''} />
      </div>

      {/* A failed save on a phone used to look like nothing had happened, which
          is how a retype or a second tap happens. The message is a live region
          above the submit button now. (ui-guidelines §7, M7) */}
      <div aria-live="assertive">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 max-w-prose"
          >
            {error}
          </div>
        )}
      </div>

      <div className="flex gap-2 pt-2">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={() => router.back()}
          disabled={pending}
        >
          Cancel
        </Button>
        <Button type="submit" size="lg" className="flex-1" disabled={pending}>
          {pending ? 'Saving…' : initial ? 'Save changes' : 'Create client'}
        </Button>
      </div>
    </form>
  );
}
