// Webshop orders for one client, plus their lifetime figures.
//
// This is the point of step 2: a Client is the single place a person's whole
// history lives, so a repeat buyer reads as one person with four orders rather
// than four orders that happen to share an e-mail.

import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { centsToEur } from '@/lib/money';
import { fmtDateLux, fmtDateShortLux } from '@/lib/date';
import { clientOrderTotals } from '@/lib/order-client';
import { OrderStatusBadge } from '../../../orders/OrderStatusBadge';

export async function ClientOrders({ clientId }: { clientId: string }) {
  const [orders, totals] = await Promise.all([
    prisma.order.findMany({
      where: { clientId },
      orderBy: { placedAt: 'desc' },
      take: 100,
      select: { id: true, ref: true, status: true, placedAt: true, totalCents: true },
    }),
    clientOrderTotals(prisma, clientId),
  ]);

  if (orders.length === 0) {
    return (
      <Card className="mt-4">
        <CardBody>
          <div className="font-display font-semibold mb-1">Webshop orders</div>
          <p className="text-sm text-neutral-600 max-w-prose">
            No webshop orders for this client yet. A paid order from the shop on fitotech.lu
            attaches itself here as soon as it is paid, matched on the e-mail address above.
          </p>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card className="mt-4 overflow-hidden">
      <CardBody className="pb-4">
        <div className="font-display font-semibold mb-3">Webshop orders</div>

        {/* Lifetime figures — the four numbers worth knowing about a buyer. */}
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <dt className="text-xs uppercase tracking-wide text-neutral-500 font-semibold">
              Paid orders
            </dt>
            <dd className="mt-0.5 font-display text-2xl font-bold text-neutral-900 tabular-nums leading-none">
              {totals.paidCount}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-neutral-500 font-semibold">
              Total paid
            </dt>
            <dd className="mt-0.5 font-display text-2xl font-bold text-neutral-900 tabular-nums leading-none">
              {centsToEur(totals.paidCents)}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-neutral-500 font-semibold">
              First order
            </dt>
            <dd className="mt-0.5 text-sm text-neutral-700 tabular-nums">
              {totals.firstOrderAt ? fmtDateLux(totals.firstOrderAt) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-neutral-500 font-semibold">
              Last order
            </dt>
            <dd className="mt-0.5 text-sm text-neutral-700 tabular-nums">
              {totals.lastOrderAt ? fmtDateLux(totals.lastOrderAt) : '—'}
            </dd>
          </div>
        </dl>

        {totals.paidCount === 0 && (
          <p className="mt-3 text-sm text-neutral-600 max-w-prose">
            Nothing paid yet — the orders below were attached by hand or are still waiting for a
            payment, so they count for nothing.
          </p>
        )}
      </CardBody>

      {/* Phone: one card per order. Desk: the same rows as a table. */}
      <ul className="md:hidden border-t border-neutral-200 divide-y divide-neutral-200">
        {orders.map((o) => (
          <li key={o.id}>
            <Link
              href={`/orders/${o.ref}`}
              className="block p-4 min-h-11 active:bg-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium text-neutral-900 tabular-nums">{o.ref}</span>
                <span className="shrink-0 font-semibold text-neutral-900 tabular-nums">
                  {centsToEur(o.totalCents)}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <OrderStatusBadge status={o.status} />
                <span className="text-xs text-neutral-500 tabular-nums">
                  {fmtDateShortLux(o.placedAt)}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <table className="hidden md:table w-full text-sm border-t border-neutral-200">
        <caption className="sr-only">Webshop orders for this client, newest first</caption>
        <thead className="bg-neutral-50 text-left text-neutral-600">
          <tr>
            <th scope="col" className="px-4 py-2 font-medium">Order</th>
            <th scope="col" className="px-4 py-2 font-medium">Placed</th>
            <th scope="col" className="px-4 py-2 font-medium">Status</th>
            <th scope="col" className="px-4 py-2 font-medium text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200">
          {orders.map((o) => (
            <tr key={o.id} className="hover:bg-neutral-50 focus-within:bg-neutral-50">
              <td className="px-4 py-2.5 font-medium text-neutral-900">
                <Link
                  href={`/orders/${o.ref}`}
                  className="block rounded tabular-nums hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  {o.ref}
                </Link>
              </td>
              <td className="px-4 py-2.5 whitespace-nowrap text-neutral-700 tabular-nums">
                {fmtDateLux(o.placedAt)}
              </td>
              <td className="px-4 py-2.5">
                <OrderStatusBadge status={o.status} />
              </td>
              <td className="px-4 py-2.5 text-right font-medium tabular-nums">
                {centsToEur(o.totalCents)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {orders.length === 100 && (
        <p className="px-4 py-3 text-xs text-neutral-500 border-t border-neutral-200">
          100 most recent orders shown.
        </p>
      )}
    </Card>
  );
}
