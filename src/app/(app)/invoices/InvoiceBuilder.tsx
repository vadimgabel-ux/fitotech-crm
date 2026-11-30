'use client';

import { useActionState, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { centsToEur } from '@/lib/money';
import { createInvoice, updateInvoice } from './actions';
import { lineAmounts } from '@/lib/money';

type ClientOption = { id: string; name: string };
type ProductOption = {
  id: string;
  name: string;
  unit: string;
  defaultPriceCents: number;
  defaultVatRate: string; // Decimal serialized as string
  priceIncludesVat: boolean;
};

type Line = {
  key: string;
  productId: string | null;
  description: string;
  quantity: number;
  unit: string;
  unitPriceCents: number;
  vatRate: number;
  /** true = unitPriceCents is the price the customer pays, VAT included. */
  priceIncludesVat: boolean;
};

export type InvoiceInitial = {
  id: string;
  clientId: string;
  issuedAt: string;
  dueAt: string;
  notes: string;
  items: Omit<Line, 'key'>[];
};

function newKey() {
  return Math.random().toString(36).slice(2, 10);
}

function toEuros(cents: number): string {
  return (cents / 100).toFixed(2);
}

function parseEuros(s: string): number {
  const normalized = s.replace(',', '.').trim();
  const n = Number(normalized);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

function emptyLine(): Line {
  return {
    key: newKey(),
    productId: null,
    description: '',
    quantity: 1,
    unit: 'pcs',
    unitPriceCents: 0,
    vatRate: 3,
    priceIncludesVat: false,
  };
}

function lineFromProduct(p: ProductOption): Line {
  return {
    key: newKey(),
    productId: p.id,
    description: p.name,
    quantity: 1,
    unit: p.unit,
    unitPriceCents: p.defaultPriceCents,
    vatRate: Number(p.defaultVatRate),
    priceIncludesVat: p.priceIncludesVat,
  };
}

export function InvoiceBuilder({
  clients,
  products,
  today,
  defaultDueAt,
  initial,
  defaultClientId,
}: {
  clients: ClientOption[];
  products: ProductOption[];
  today: string;
  defaultDueAt: string;
  initial?: InvoiceInitial;
  /** Pre-selected client when the invoice was started from someone's card. */
  defaultClientId?: string;
}) {
  const router = useRouter();
  const action = initial ? updateInvoice.bind(null, initial.id) : createInvoice;
  const [error, formAction, pending] = useActionState(action, null);

  // Starting from a client's card should not ask who the invoice is for; the
  // first name in the list is only a fallback for the bare /invoices/new.
  const [clientId, setClientId] = useState(
    initial?.clientId ??
      (defaultClientId && clients.some((c) => c.id === defaultClientId)
        ? defaultClientId
        : clients[0]?.id ?? ''),
  );
  const [issuedAt, setIssuedAt] = useState(initial?.issuedAt ?? today);
  const [dueAt, setDueAt] = useState(initial?.dueAt ?? defaultDueAt);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [pickerOpen, setPickerOpen] = useState(false);

  const [lines, setLines] = useState<Line[]>(
    initial?.items.length
      ? initial.items.map((l) => ({ ...l, key: newKey() }))
      : [emptyLine()],
  );

  // Both of these used to carry their own copy of the line formula. They now
  // call the same helper the server action and the PDF use, so a VAT-inclusive
  // line cannot add up to one figure here and another on the issued invoice.
  const totals = useMemo(() => {
    let subtotal = 0;
    let vat = 0;
    for (const l of lines) {
      const a = lineAmounts(l.quantity, l.unitPriceCents, l.vatRate, l.priceIncludesVat);
      subtotal += a.subtotalCents;
      vat += a.vatCents;
    }
    return { subtotal, vat, total: subtotal + vat };
  }, [lines]);

  const vatBreakdown = useMemo(() => {
    const byRate = new Map<number, { net: number; vat: number }>();
    for (const l of lines) {
      const a = lineAmounts(l.quantity, l.unitPriceCents, l.vatRate, l.priceIncludesVat);
      const acc = byRate.get(l.vatRate) ?? { net: 0, vat: 0 };
      byRate.set(l.vatRate, { net: acc.net + a.subtotalCents, vat: acc.vat + a.vatCents });
    }
    return Array.from(byRate.entries()).sort(([a], [b]) => a - b);
  }, [lines]);

  function pickProduct(key: string, productId: string) {
    const p = products.find((x) => x.id === productId);
    setLines((prev) =>
      prev.map((l) =>
        l.key === key
          ? p
            ? {
                ...l,
                productId: p.id,
                description: p.name,
                unit: p.unit,
                unitPriceCents: p.defaultPriceCents,
                vatRate: Number(p.defaultVatRate),
                priceIncludesVat: p.priceIncludesVat,
              }
            : { ...l, productId: null }
          : l,
      ),
    );
  }

  function patchLine(key: string, patch: Partial<Line>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function addLineAfter(afterKey: string | null) {
    setLines((prev) => {
      const next = emptyLine();
      if (afterKey == null) return [...prev, next];
      const idx = prev.findIndex((l) => l.key === afterKey);
      if (idx < 0) return [...prev, next];
      return [...prev.slice(0, idx + 1), next, ...prev.slice(idx + 1)];
    });
  }

  function removeLine(key: string) {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.key !== key) : prev));
  }

  function addFromCatalog(ids: string[]) {
    const picked = ids
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is ProductOption => Boolean(p));
    if (picked.length === 0) {
      setPickerOpen(false);
      return;
    }
    setLines((prev) => {
      const newLines = picked.map(lineFromProduct);
      // If only one blank line exists, replace it with the picked products.
      const onlyBlank =
        prev.length === 1 &&
        prev[0].productId == null &&
        prev[0].description.trim() === '' &&
        prev[0].unitPriceCents === 0;
      return onlyBlank ? newLines : [...prev, ...newLines];
    });
    setPickerOpen(false);
  }

  const payload = {
    clientId,
    issuedAt,
    dueAt: dueAt || undefined,
    notes: notes || undefined,
    items: lines.map((l) => ({
      productId: l.productId,
      description: l.description,
      quantity: l.quantity,
      unit: l.unit,
      unitPriceCents: l.unitPriceCents,
      vatRate: l.vatRate,
      priceIncludesVat: l.priceIncludesVat,
    })),
  };

  const canSubmit =
    clientId &&
    issuedAt &&
    lines.length > 0 &&
    lines.every((l) => l.description.trim() && l.quantity > 0);

  const addedProductIds = new Set(
    lines.map((l) => l.productId).filter((x): x is string => Boolean(x)),
  );

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="payload" value={JSON.stringify(payload)} />

      {/* Header fields */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="client">Client</Label>
          <Select
            id="client"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            required
          >
            <option value="" disabled>
              Select client…
            </option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="issuedAt">Issue date</Label>
            <Input
              id="issuedAt"
              type="date"
              value={issuedAt}
              onChange={(e) => setIssuedAt(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="dueAt">Due date</Label>
            <Input
              id="dueAt"
              type="date"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Line items */}
      <div>
        <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
          <Label className="mb-0">Line items</Label>
          <div className="flex items-center gap-4 text-sm">
            <a
              href="/admin/products"
              target="_blank"
              className="inline-flex items-center justify-center min-h-11 min-w-11 px-1 text-neutral-500 hover:text-neutral-800"
            >
              Edit catalog ↗
            </a>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center justify-center min-h-11 min-w-11 px-1 text-brand-700 font-medium hover:text-brand-800"
            >
              + Pick from catalog
            </button>
            <button
              type="button"
              onClick={() => addLineAfter(null)}
              className="inline-flex items-center justify-center min-h-11 min-w-11 px-1 text-brand-700 font-medium hover:text-brand-800"
            >
              + Add blank line
            </button>
          </div>
        </div>

        <ul className="space-y-3">
          {lines.map((l, idx) => (
            <li
              key={l.key}
              className="rounded-lg border border-neutral-200 p-3 bg-neutral-50/40"
            >
              <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
                <span className="text-xs text-neutral-500">Line {idx + 1}</span>
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => addLineAfter(l.key)}
                    className="inline-flex items-center justify-center min-h-11 min-w-11 px-1 text-brand-700 hover:text-brand-800 font-medium"
                  >
                    + Add line below
                  </button>
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLine(l.key)}
                      className="inline-flex items-center justify-center min-h-11 min-w-11 px-1 text-red-600 hover:text-red-700"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="grid sm:grid-cols-6 gap-2">
                <div className="sm:col-span-3">
                  <Select
                    value={l.productId ?? ''}
                    onChange={(e) => pickProduct(l.key, e.target.value)}
                  >
                    <option value="">— Custom line —</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                  {!l.productId && (
                    <Input
                      className="mt-2"
                      placeholder="Description"
                      value={l.description}
                      onChange={(e) => patchLine(l.key, { description: e.target.value })}
                      required
                    />
                  )}
                </div>

                <div>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    value={l.quantity}
                    onChange={(e) =>
                      patchLine(l.key, { quantity: Math.max(1, Number(e.target.value) || 1) })
                    }
                    placeholder="Qty"
                  />
                  <div className="text-xs text-neutral-500 text-center mt-1">{l.unit}</div>
                </div>

                <div>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={toEuros(l.unitPriceCents)}
                    onChange={(e) =>
                      patchLine(l.key, { unitPriceCents: parseEuros(e.target.value) })
                    }
                    placeholder="Rate"
                  />
                  <div className="text-xs text-neutral-500 text-center mt-1">
                    {l.priceIncludesVat ? '€/unit, VAT in' : '€/unit, net'}
                  </div>
                </div>

                <div>
                  <Select
                    value={String(l.vatRate)}
                    onChange={(e) => patchLine(l.key, { vatRate: Number(e.target.value) })}
                  >
                    <option value="0">0%</option>
                    <option value="3">3%</option>
                    <option value="8">8%</option>
                    <option value="14">14%</option>
                    <option value="17">17%</option>
                  </Select>
                  <div className="text-xs text-neutral-500 text-center mt-1">VAT</div>
                </div>
              </div>

              <div className="mt-2 text-right text-sm tabular-nums text-neutral-700">
                {/* The net figure, so the column adds up to Subtotal below —
                    on a VAT-inclusive line that is the amount carved out of
                    what the customer pays, not the price that was typed. */}
                {centsToEur(
                  lineAmounts(l.quantity, l.unitPriceCents, l.vatRate, l.priceIncludesVat)
                    .subtotalCents,
                )}{' '}
                <span className="text-xs text-neutral-500">net</span>
              </div>
            </li>
          ))}
        </ul>

        {/* Sticky-ish bottom action: easy to add the next line without scrolling to the header */}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="flex-1 min-w-[160px] rounded-lg border border-dashed border-brand-300 text-brand-700 hover:bg-brand-50/50 min-h-11 py-2.5 text-sm font-medium transition-colors"
          >
            + Pick from catalog
          </button>
          <button
            type="button"
            onClick={() => addLineAfter(null)}
            className="flex-1 min-w-[160px] rounded-lg border border-dashed border-neutral-300 text-neutral-700 hover:bg-neutral-50 min-h-11 py-2.5 text-sm font-medium transition-colors"
          >
            + Add blank line
          </button>
        </div>
      </div>

      {/* Notes */}
      <div>
        <Label htmlFor="notes">Notes (optional)</Label>
        <Input
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Shown on invoice if filled"
        />
      </div>

      {/* Totals */}
      <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 space-y-1 text-sm">
        <div className="flex justify-between">
          <span className="text-neutral-600">Subtotal</span>
          <span className="tabular-nums">{centsToEur(totals.subtotal)}</span>
        </div>
        {vatBreakdown.map(([rate, v]) => (
          <div key={rate} className="flex justify-between">
            <span className="text-neutral-600">VAT {rate}%</span>
            <span className="tabular-nums">{centsToEur(v.vat)}</span>
          </div>
        ))}
        <div className="flex justify-between pt-2 mt-2 border-t border-neutral-200 font-semibold text-base">
          <span>Total</span>
          <span className="tabular-nums">{centsToEur(totals.total)}</span>
        </div>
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
        <Button type="submit" size="lg" className="flex-1" disabled={pending || !canSubmit}>
          {pending ? 'Saving…' : initial ? 'Save changes' : 'Create invoice'}
        </Button>
      </div>

      {pickerOpen && (
        <CatalogPicker
          products={products}
          alreadyAdded={addedProductIds}
          onClose={() => setPickerOpen(false)}
          onAdd={addFromCatalog}
        />
      )}
    </form>
  );
}

function CatalogPicker({
  products,
  alreadyAdded,
  onAdd,
  onClose,
}: {
  products: ProductOption[];
  alreadyAdded: Set<string>;
  onAdd: (ids: string[]) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const searchRef = useRef<HTMLInputElement>(null);

  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () => (q ? products.filter((p) => p.name.toLowerCase().includes(q)) : products),
    [products, q],
  );

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const count = selected.size;

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl sm:rounded-2xl bg-white sm:my-10 flex flex-col max-h-full sm:max-h-[85vh] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-lg text-neutral-900">Pick products</h2>
            <p className="text-xs text-neutral-500">
              Tap items you want to add — set quantities after.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center min-w-11 min-h-11 rounded-full text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            aria-label="Close"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="p-3 border-b border-neutral-200">
          <Input
            ref={searchRef}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name…"
          />
        </div>

        <div className="flex-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-neutral-500">No matches.</div>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {filtered.map((p) => {
                const isChecked = selected.has(p.id);
                const isAlready = alreadyAdded.has(p.id);
                return (
                  <li key={p.id}>
                    <label
                      className={
                        'flex items-center gap-3 p-3 cursor-pointer active:bg-neutral-50 ' +
                        (isChecked ? 'bg-brand-50/50' : '')
                      }
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggle(p.id)}
                        className="h-5 w-5 rounded border-neutral-300 text-brand-700 focus:ring-brand-500"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-medium text-neutral-900 truncate">
                            {p.name}
                          </span>
                          <span className="text-sm tabular-nums text-neutral-700 shrink-0">
                            {centsToEur(p.defaultPriceCents)} / {p.unit}
                          </span>
                        </div>
                        <div className="text-xs text-neutral-500">
                          VAT {Number(p.defaultVatRate).toFixed(0)}%
                          {p.priceIncludesVat ? ' · price includes VAT' : ''}
                          {isAlready && (
                            <span className="ml-2 text-brand-700">· already on invoice</span>
                          )}
                        </div>
                      </div>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="p-3 border-t border-neutral-200 flex gap-2 sticky bottom-0 bg-white">
          <Button type="button" variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            size="md"
            className="flex-1"
            disabled={count === 0}
            onClick={() => onAdd(Array.from(selected))}
          >
            Add {count > 0 ? `${count} product${count === 1 ? '' : 's'}` : ''}
          </Button>
        </div>
      </div>
    </div>
  );
}
