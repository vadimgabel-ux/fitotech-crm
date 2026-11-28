'use client';

import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { updateCompany } from './actions';

type Initial = {
  name: string;
  addressLine1: string;
  addressLine2: string | null;
  postalCode: string | null;
  city: string | null;
  country: string;
  vatNumber: string | null;
  rcsNumber: string | null;
  iban: string | null;
  bic: string | null;
  email: string;
  phone: string | null;
  website: string | null;
  invoicePrefix: string;
  invoiceNextSequence: number;
  defaultVatRate: string;
  defaultPaymentDays: number;
  invoiceFooter: string | null;
};

export function CompanyForm({ initial }: { initial: Initial }) {
  const router = useRouter();
  const [error, action, pending] = useActionState(updateCompany, null);

  return (
    <form action={action} className="space-y-6">
      <section className="space-y-4">
        <h2 className="font-display font-semibold text-neutral-900">Identity</h2>
        <div>
          <Label htmlFor="name">Legal name</Label>
          <Input id="name" name="name" defaultValue={initial.name} required />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="vatNumber">VAT number</Label>
            <Input id="vatNumber" name="vatNumber" defaultValue={initial.vatNumber ?? ''} />
          </div>
          <div>
            <Label htmlFor="rcsNumber">RCS number</Label>
            <Input id="rcsNumber" name="rcsNumber" defaultValue={initial.rcsNumber ?? ''} />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display font-semibold text-neutral-900">Address</h2>
        <div>
          <Label htmlFor="addressLine1">Street</Label>
          <Input id="addressLine1" name="addressLine1" defaultValue={initial.addressLine1} required />
        </div>
        <div>
          <Label htmlFor="addressLine2">Address line 2</Label>
          <Input id="addressLine2" name="addressLine2" defaultValue={initial.addressLine2 ?? ''} />
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <Label htmlFor="postalCode">Postal code</Label>
            <Input id="postalCode" name="postalCode" defaultValue={initial.postalCode ?? ''} />
          </div>
          <div className="col-span-2">
            <Label htmlFor="city">City</Label>
            <Input id="city" name="city" defaultValue={initial.city ?? ''} />
          </div>
        </div>
        <div>
          <Label htmlFor="country">Country</Label>
          <Input id="country" name="country" defaultValue={initial.country} required />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display font-semibold text-neutral-900">Contact</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" defaultValue={initial.email} required />
          </div>
          <div>
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" name="phone" defaultValue={initial.phone ?? ''} />
          </div>
        </div>
        <div>
          <Label htmlFor="website">Website</Label>
          <Input id="website" name="website" defaultValue={initial.website ?? ''} />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display font-semibold text-neutral-900">Bank</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="iban">IBAN</Label>
            <Input id="iban" name="iban" defaultValue={initial.iban ?? ''} />
          </div>
          <div>
            <Label htmlFor="bic">BIC</Label>
            <Input id="bic" name="bic" defaultValue={initial.bic ?? ''} />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display font-semibold text-neutral-900">Invoices</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <Label htmlFor="invoicePrefix">Number prefix</Label>
            <Input id="invoicePrefix" name="invoicePrefix" defaultValue={initial.invoicePrefix} required />
          </div>
          <div>
            <Label htmlFor="invoiceNextSequence">Next number</Label>
            <Input
              id="invoiceNextSequence"
              name="invoiceNextSequence"
              type="number"
              min="1"
              step="1"
              defaultValue={initial.invoiceNextSequence}
              required
            />
          </div>
          <div>
            <Label htmlFor="defaultPaymentDays">Payment days</Label>
            <Input
              id="defaultPaymentDays"
              name="defaultPaymentDays"
              type="number"
              min="0"
              step="1"
              defaultValue={initial.defaultPaymentDays}
              required
            />
          </div>
        </div>
        <div>
          <Label htmlFor="defaultVatRate">Default VAT rate (%)</Label>
          <Input
            id="defaultVatRate"
            name="defaultVatRate"
            type="number"
            min="0"
            max="100"
            step="0.01"
            defaultValue={initial.defaultVatRate}
            required
          />
        </div>
        <div>
          <Label htmlFor="invoiceFooter">Invoice footer (optional)</Label>
          <Input id="invoiceFooter" name="invoiceFooter" defaultValue={initial.invoiceFooter ?? ''} />
        </div>
      </section>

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

      <div className="flex gap-2">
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
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  );
}
