import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { centsToEur } from '@/lib/money';
import { fmtDate, luxDateInputValue } from '@/lib/date';
import { StatusBadge } from '../StatusBadge';
import {
  CancelInvoiceButton,
  NotPaidAfterAllButton,
  PaidOnForm,
  RestoreInvoiceButton,
} from '../StatusActions';
import { SendEmailButton } from '../SendEmailButton';
import { DeleteInvoiceButton } from '../DeleteInvoiceButton';
import { CloneInvoiceButton } from '../CloneInvoiceButton';
import { PrintButton } from '../PrintButton';
import { invoiceState } from '@/lib/invoice-status';

export const dynamic = 'force-dynamic';

export default async function InvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sent?: string }>;
}) {
  const { id } = await params;
  const { sent } = await searchParams;
  const inv = await prisma.invoice.findUnique({
    where: { id },
    include: {
      client: true,
      items: { orderBy: { position: 'asc' } },
      createdBy: { select: { name: true } },
    },
  });
  if (!inv) notFound();

  const state = invoiceState(inv);
  const isCancelled = state === 'CANCELLED';
  const isPaid = state === 'PAID';
  const today = luxDateInputValue();

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader
        title={inv.number}
        subtitle={`Issued ${fmtDate(inv.issuedAt)}${inv.dueAt ? ` · Due ${fmtDate(inv.dueAt)}` : ''}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <PrintButton pdfUrl={`/invoices/${inv.id}/pdf`} />
            <Link href={`/invoices/${inv.id}/pdf?download=1`}>
              <Button variant="secondary" size="md">
                Download
              </Button>
            </Link>
            {!isCancelled && (
              <Link href={`/invoices/${inv.id}/edit`}>
                <Button variant="secondary" size="md">
                  Edit
                </Button>
              </Link>
            )}
            <CloneInvoiceButton id={inv.id} number={inv.number} />
            {!isCancelled && (
              <SendEmailButton
                id={inv.id}
                clientName={inv.client.name}
                clientEmail={inv.client.email}
                alreadySent={!!inv.sentAt}
                number={inv.number}
                primary={!isPaid && !inv.sentAt}
              />
            )}
            {!isCancelled && !isPaid && (
              <CancelInvoiceButton
                id={inv.id}
                number={inv.number}
                totalLabel={centsToEur(inv.totalCents)}
              />
            )}
            <DeleteInvoiceButton id={inv.id} number={inv.number} />
          </div>
        }
      />

      {/* Anything that left the building says so on the destination, and names
          the recipient — the user cannot verify a sent e-mail by looking.
          aria-live so VoiceOver announces it on the phone. (§7, §9) */}
      <div className="mb-5 flex flex-wrap items-center gap-3" aria-live="polite">
        <StatusBadge status={state} />
        <span className="text-sm text-neutral-600">
          {inv.sentAt ? `E-mailed on ${fmtDate(inv.sentAt)}` : 'Not e-mailed'}
        </span>
        {sent && (
          <span className="text-sm text-brand-800 bg-brand-50 border border-brand-200 rounded-full px-3 py-1">
            Invoice {inv.number} sent to {inv.client.email ?? 'the client'}
          </span>
        )}
      </div>

      {/* Payment does not depend on e-mail: any invoice that is not cancelled
          can be marked paid, on the day the money arrived. */}
      <Card className="mb-5">
        <CardBody>
          {isCancelled ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-neutral-700">
                Cancelled on {fmtDate(inv.cancelledAt!)}. It does not count as owed.
              </p>
              <RestoreInvoiceButton id={inv.id} />
            </div>
          ) : isPaid ? (
            <div className="flex flex-wrap items-end justify-between gap-4">
              <PaidOnForm id={inv.id} today={today} paidOn={luxDateInputValue(inv.paidAt!)} />
              <NotPaidAfterAllButton
                id={inv.id}
                number={inv.number}
                paidOnLabel={fmtDate(inv.paidAt!)}
              />
            </div>
          ) : (
            <PaidOnForm id={inv.id} today={today} />
          )}
        </CardBody>
      </Card>

      <Card className="mb-5">
        <CardBody>
          <div className="grid sm:grid-cols-2 gap-6">
            <div>
              <div className="text-xs text-neutral-500 uppercase tracking-wide mb-1">
                Bill to
              </div>
              <div className="font-medium text-neutral-900">{inv.client.name}</div>
              {inv.client.street && <div className="text-sm">{inv.client.street}</div>}
              {(inv.client.city || inv.client.postalCode) && (
                <div className="text-sm">
                  {[inv.client.postalCode, inv.client.city].filter(Boolean).join(' ')}
                </div>
              )}
              <div className="text-sm">{inv.client.country}</div>
              {inv.client.vatNumber && (
                <div className="text-sm text-neutral-500 mt-1">VAT {inv.client.vatNumber}</div>
              )}
            </div>
            <div className="text-sm">
              <div className="flex justify-between">
                <span className="text-neutral-500">Issue date</span>
                <span>{fmtDate(inv.issuedAt)}</span>
              </div>
              {inv.dueAt && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">Due date</span>
                  <span>{fmtDate(inv.dueAt)}</span>
                </div>
              )}
              {inv.sentAt && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">E-mailed</span>
                  <span>{fmtDate(inv.sentAt)}</span>
                </div>
              )}
              {inv.paidAt && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">Paid</span>
                  <span>{fmtDate(inv.paidAt)}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-500 mt-3">
                <span>Created by</span>
                <span>{inv.createdBy.name}</span>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* The line items, twice: a table from md: up, a card per line below it.
          The six-column table used to be clipped by this card's own
          `overflow-hidden` at 390 px, so Amount and VAT — the two figures the
          user is standing at a client's door to check — were unreachable.
          (ui-guidelines §5) */}
      <Card className="overflow-hidden">
        <div className="hidden md:block">
          <table className="w-full text-sm">
            <caption className="sr-only">Line items on invoice {inv.number}</caption>
            <thead className="bg-neutral-50 text-neutral-600 text-left">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium w-8">#</th>
                <th scope="col" className="px-4 py-2 font-medium">Description</th>
                <th scope="col" className="px-4 py-2 font-medium text-right">Qty</th>
                <th scope="col" className="px-4 py-2 font-medium text-right">Rate</th>
                <th scope="col" className="px-4 py-2 font-medium text-right">VAT</th>
                <th scope="col" className="px-4 py-2 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {inv.items.map((it, idx) => (
                <tr key={it.id}>
                  <td className="px-4 py-2.5 text-neutral-500 tabular-nums">{idx + 1}</td>
                  <td className="px-4 py-2.5">{it.description}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">
                    {it.quantity} {it.unit}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">
                    {centsToEur(it.unitPriceCents)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{it.vatRate.toString()}%</td>
                  <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">
                    {centsToEur(it.subtotalCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ul className="md:hidden divide-y divide-neutral-200">
          {inv.items.map((it, idx) => (
            <li key={it.id} className="p-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium text-neutral-900">
                  <span className="text-neutral-500 tabular-nums">{idx + 1}. </span>
                  {it.description}
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-neutral-900">
                  {centsToEur(it.subtotalCents)}
                </span>
              </div>
              <div className="mt-1 text-xs text-neutral-500 tabular-nums">
                {it.quantity} {it.unit} × {centsToEur(it.unitPriceCents)} · VAT{' '}
                {it.vatRate.toString()}%
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <div className="flex justify-end mt-5">
        <div className="w-full sm:w-72 bg-white rounded-xl border border-neutral-200 p-4 space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-neutral-600">Subtotal</span>
            <span className="tabular-nums">{centsToEur(inv.subtotalCents)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-600">VAT</span>
            <span className="tabular-nums">{centsToEur(inv.vatCents)}</span>
          </div>
          <div className="flex justify-between pt-2 mt-2 border-t border-neutral-200 font-semibold text-base">
            <span>Total</span>
            <span className="tabular-nums">{centsToEur(inv.totalCents)}</span>
          </div>
        </div>
      </div>

      {inv.notes && (
        <Card className="mt-5">
          <CardBody>
            <div className="text-xs text-neutral-500 uppercase tracking-wide mb-1">Notes</div>
            <div className="text-sm whitespace-pre-wrap">{inv.notes}</div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
