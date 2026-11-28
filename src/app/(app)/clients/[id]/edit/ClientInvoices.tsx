// What we have billed this client, and what they still owe.
//
// Webshop orders were already on this page; invoices are how the restaurants
// and hotels are actually billed, so their absence was the bigger hole. Same
// family as ClientOrders and ClientTasks down to the card/table split, so the
// page reads as one screen rather than three designs that share a client id.
//
// `effectiveStatus` is used rather than the stored status because a SENT
// invoice past its due date is OVERDUE on every other screen in the app, and
// a client page that disagreed with the invoice list about who is late would
// be worse than no panel at all.

import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { InvoiceStatus } from '@prisma/client';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { centsToEur } from '@/lib/money';
import { fmtDateLux, fmtDateShortLux } from '@/lib/date';
import { effectiveStatus } from '@/lib/invoice-status';
import { StatusBadge } from '../../../invoices/StatusBadge';

const CAP = 100;

export async function ClientInvoices({ clientId }: { clientId: string }) {
  const invoices = await prisma.invoice.findMany({
    where: { clientId },
    orderBy: [{ sequence: 'desc' }],
    take: CAP,
    select: {
      id: true,
      number: true,
      issuedAt: true,
      dueAt: true,
      status: true,
      totalCents: true,
    },
  });

  // Plain /invoices/new, with no ?client=. The invoice builder is a client
  // component that does not read a query parameter, so passing one would
  // promise a pre-filled client and deliver an empty picker. Pre-filling it
  // is worth doing, but it is a change to the builder, not to this link.
  const newInvoice = (
    <Link href="/invoices/new" className="inline-flex">
      <Button variant="secondary" size="md">
        New invoice
      </Button>
    </Link>
  );

  if (invoices.length === 0) {
    return (
      <Card className="mt-4">
        <CardBody>
          <div className="font-display font-semibold mb-1">Invoices</div>
          <p className="max-w-prose text-sm text-neutral-600">
            Nothing billed to this client yet. An invoice raised for them appears here with its
            number, date and whether it has been paid.
          </p>
          <div className="mt-3">{newInvoice}</div>
        </CardBody>
      </Card>
    );
  }

  // The three figures worth knowing about somebody you bill: what they have
  // paid, what is still out, and how much of that is late.
  const rows = invoices.map((i) => ({ ...i, effective: effectiveStatus(i) }));
  const paidCents = rows
    .filter((i) => i.effective === InvoiceStatus.PAID)
    .reduce((s, i) => s + i.totalCents, 0);
  const openRows = rows.filter(
    (i) => i.effective === InvoiceStatus.SENT || i.effective === InvoiceStatus.OVERDUE,
  );
  const openCents = openRows.reduce((s, i) => s + i.totalCents, 0);
  const overdueRows = rows.filter((i) => i.effective === InvoiceStatus.OVERDUE);
  const overdueCents = overdueRows.reduce((s, i) => s + i.totalCents, 0);

  return (
    <Card className="mt-4 overflow-hidden">
      <CardBody className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-display font-semibold">Invoices</div>
            <p className="mt-0.5 text-sm text-neutral-500 tabular-nums">
              {rows.length} {rows.length === 1 ? 'invoice' : 'invoices'}
              {openRows.length > 0 && ` · ${openRows.length} unpaid`}
              {overdueRows.length > 0 && ` · ${overdueRows.length} overdue`}
            </p>
          </div>
          {newInvoice}
        </div>

        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Paid
            </dt>
            <dd className="mt-0.5 font-display text-2xl font-bold leading-none text-neutral-900 tabular-nums">
              {centsToEur(paidCents)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Outstanding
            </dt>
            <dd className="mt-0.5 font-display text-2xl font-bold leading-none text-neutral-900 tabular-nums">
              {centsToEur(openCents)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Overdue
            </dt>
            <dd
              className={`mt-0.5 font-display text-2xl font-bold leading-none tabular-nums ${
                overdueCents > 0 ? 'text-amber-800' : 'text-neutral-900'
              }`}
            >
              {centsToEur(overdueCents)}
            </dd>
          </div>
        </dl>
      </CardBody>

      {/* Phone: one card per invoice, the whole card tappable. */}
      <ul className="md:hidden border-t border-neutral-200 divide-y divide-neutral-200">
        {rows.map((i) => (
          <li key={i.id}>
            <Link
              href={`/invoices/${i.id}`}
              className="block min-h-11 p-4 active:bg-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium text-neutral-900 tabular-nums">{i.number}</span>
                <span className="shrink-0 font-semibold text-neutral-900 tabular-nums">
                  {centsToEur(i.totalCents)}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <StatusBadge status={i.effective} />
                <span className="text-xs text-neutral-500 tabular-nums">
                  {fmtDateShortLux(i.issuedAt)}
                  {i.dueAt && ` · due ${fmtDateShortLux(i.dueAt)}`}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {/* Desk: the same invoices as a table. */}
      <table className="hidden w-full border-t border-neutral-200 text-sm md:table">
        <caption className="sr-only">Invoices raised for this client, newest first</caption>
        <thead className="bg-neutral-50 text-left text-neutral-600">
          <tr>
            <th scope="col" className="px-4 py-2 font-medium">Invoice</th>
            <th scope="col" className="px-4 py-2 font-medium">Issued</th>
            <th scope="col" className="px-4 py-2 font-medium">Due</th>
            <th scope="col" className="px-4 py-2 font-medium">Status</th>
            <th scope="col" className="px-4 py-2 font-medium text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200">
          {rows.map((i) => (
            <tr key={i.id} className="hover:bg-neutral-50 focus-within:bg-neutral-50">
              <td className="px-4 py-2.5 font-medium text-neutral-900">
                <Link
                  href={`/invoices/${i.id}`}
                  className="block rounded tabular-nums hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  {i.number}
                </Link>
              </td>
              <td className="whitespace-nowrap px-4 py-2.5 text-neutral-700 tabular-nums">
                {fmtDateLux(i.issuedAt)}
              </td>
              <td className="whitespace-nowrap px-4 py-2.5 text-neutral-700 tabular-nums">
                {i.dueAt ? fmtDateLux(i.dueAt) : '—'}
              </td>
              <td className="px-4 py-2.5">
                <StatusBadge status={i.effective} />
              </td>
              <td className="px-4 py-2.5 text-right font-medium tabular-nums">
                {centsToEur(i.totalCents)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {rows.length === CAP && (
        <p className="border-t border-neutral-200 px-4 py-3 text-xs text-neutral-500">
          The {CAP} most recent invoices are shown.
        </p>
      )}
    </Card>
  );
}
