import Link from 'next/link';
import { notFound } from 'next/navigation';
import { InvoiceStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { centsToEur } from '@/lib/money';
import { fmtDate } from '@/lib/date';
import { StatusBadge } from '../StatusBadge';
import { StatusAction } from '../StatusActions';
import { SendEmailButton } from '../SendEmailButton';
import { DeleteInvoiceButton } from '../DeleteInvoiceButton';
import { CloneInvoiceButton } from '../CloneInvoiceButton';
import { PrintButton } from '../PrintButton';
import { effectiveStatus } from '@/lib/invoice-status';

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

  const isDraft = inv.status === InvoiceStatus.DRAFT;
  const isSent = inv.status === InvoiceStatus.SENT;
  const isCancelled = inv.status === InvoiceStatus.CANCELLED;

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
            {(isDraft || isSent) && (
              <SendEmailButton
                id={inv.id}
                clientName={inv.client.name}
                clientEmail={inv.client.email}
                alreadySent={!!inv.sentAt}
              />
            )}
            {isSent && (
              <StatusAction id={inv.id} nextStatus="PAID" label="Mark as Paid" />
            )}
            {!isDraft && !isCancelled && (
              <StatusAction
                id={inv.id}
                nextStatus="CANCELLED"
                label="Cancel"
                variant="secondary"
                confirmMsg={`Cancel ${inv.number}? It stays in records with CANCELLED status.`}
              />
            )}
            <DeleteInvoiceButton id={inv.id} number={inv.number} />
          </div>
        }
      />

      <div className="mb-5 flex items-center gap-3">
        <StatusBadge status={effectiveStatus(inv)} />
        {sent && (
          <span className="text-sm text-brand-700 bg-brand-50 border border-brand-200 rounded-full px-3 py-1">
            ✓ Email sent
          </span>
        )}
      </div>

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
                  <span className="text-neutral-500">Sent</span>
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

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-neutral-600 text-left">
            <tr>
              <th className="px-4 py-2 font-medium w-8">#</th>
              <th className="px-4 py-2 font-medium">Description</th>
              <th className="px-4 py-2 font-medium text-right">Qty</th>
              <th className="px-4 py-2 font-medium text-right">Rate</th>
              <th className="px-4 py-2 font-medium text-right">VAT</th>
              <th className="px-4 py-2 font-medium text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {inv.items.map((it, idx) => (
              <tr key={it.id}>
                <td className="px-4 py-2.5 text-neutral-500">{idx + 1}</td>
                <td className="px-4 py-2.5">{it.description}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  {it.quantity} {it.unit}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  {centsToEur(it.unitPriceCents)}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">{it.vatRate.toString()}%</td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  {centsToEur(it.subtotalCents)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
