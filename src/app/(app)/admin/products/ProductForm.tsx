'use client';

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { createProduct, updateProduct } from './actions';
import { convertPriceCents } from '@/lib/money';

type Plant = { id: string; name: string };
type Initial = {
  id: string;
  name: string;
  sku: string | null;
  plantTypeId: string | null;
  packageWeightGrams: number | null;
  unit: string;
  defaultPriceCents: number;
  defaultVatRate: string;
  priceIncludesVat: boolean;
};

export function ProductForm({
  plants,
  initial,
}: {
  plants: Plant[];
  initial?: Initial;
}) {
  const router = useRouter();

  // Both figures are shown while one is typed. Quoting a restaurant net and
  // pricing a cartridge gross are both everyday, and the mistake to prevent
  // is entering one and believing it is the other.
  const [priceText, setPriceText] = useState(
    initial ? (initial.defaultPriceCents / 100).toFixed(2) : '',
  );
  const [vatText, setVatText] = useState(initial?.defaultVatRate ?? '3.00');
  const [inclusive, setInclusive] = useState(initial?.priceIncludesVat ?? false);

  const enteredCents = Math.round(Number(priceText.replace(',', '.')) * 100);
  const vatRate = Number(vatText.replace(',', '.'));
  const otherCents =
    Number.isFinite(enteredCents) && enteredCents > 0 && Number.isFinite(vatRate)
      ? convertPriceCents(enteredCents, vatRate, inclusive ? 'gross' : 'net')
      : null;
  const action = initial ? updateProduct.bind(null, initial.id) : createProduct;
  const [error, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <Label htmlFor="name">Name (as it appears on invoices)</Label>
        <Input id="name" name="name" defaultValue={initial?.name ?? ''} required />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="sku">SKU (optional)</Label>
          <Input id="sku" name="sku" defaultValue={initial?.sku ?? ''} />
        </div>
        <div>
          <Label htmlFor="plantTypeId">Plant variety</Label>
          <Select id="plantTypeId" name="plantTypeId" defaultValue={initial?.plantTypeId ?? ''}>
            <option value="">— None —</option>
            {plants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div>
          <Label htmlFor="packageWeightGrams">Package weight (g)</Label>
          <Input
            id="packageWeightGrams"
            name="packageWeightGrams"
            type="number"
            min="0"
            step="1"
            defaultValue={initial?.packageWeightGrams ?? ''}
            placeholder="20"
          />
        </div>
        <div>
          <Label htmlFor="unit">Unit</Label>
          <Input id="unit" name="unit" defaultValue={initial?.unit ?? 'pcs'} required />
        </div>
        <div>
          <Label htmlFor="defaultVatRate">VAT %</Label>
          <Input
            id="defaultVatRate"
            name="defaultVatRate"
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={vatText}
            onChange={(e) => setVatText(e.target.value)}
            required
          />
        </div>
      </div>

      <div>
        <Label htmlFor="priceEuros">
          {inclusive ? 'Price (€ per unit, VAT included)' : 'Price (€ per unit, before VAT)'}
        </Label>
        <Input
          id="priceEuros"
          name="priceEuros"
          type="text"
          inputMode="decimal"
          value={priceText}
          onChange={(e) => setPriceText(e.target.value)}
          placeholder="1.80"
          required
        />

        <label className="mt-3 flex min-h-11 items-center gap-3 text-sm text-neutral-700">
          <input
            type="checkbox"
            name="priceIncludesVat"
            checked={inclusive}
            onChange={(e) => setInclusive(e.target.checked)}
            className="h-5 w-5 rounded border-neutral-300 text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          />
          This price includes VAT
        </label>

        <p className="mt-1 text-sm text-neutral-600" aria-live="polite">
          {otherCents === null
            ? 'Enter a price to see the other figure.'
            : inclusive
              ? `€${(otherCents / 100).toFixed(2)} before VAT at ${vatRate}%.`
              : `€${(otherCents / 100).toFixed(2)} with VAT at ${vatRate}%.`}
        </p>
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
          {pending ? 'Saving…' : initial ? 'Save' : 'Create product'}
        </Button>
      </div>
    </form>
  );
}
