import Link from 'next/link';
import type { OrderStatus, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { centsToEur } from '@/lib/money';
import { fmtDateShortLux, luxMonthLabel, luxMonthStart } from '@/lib/date';
import { cn } from '@/lib/cn';
import { OrderStatusBadge } from './OrderStatusBadge';

export const dynamic = 'force-dynamic';

const FILTERS: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'PAID', label: 'Paid' },
  { key: 'SHIPPED', label: 'Shipped' },
  { key: 'CANCELLED', label: 'Cancelled' },
  { key: 'REFUNDED', label: 'Refunded' },
];

const STATUSES = ['PENDING', 'PAID', 'SHIPPED', 'CANCELLED', 'REFUNDED'] as const;

// "2 × Mild mix, 1 × Spicy mix" — truncated to two lines' worth on the row.
function itemsSummary(items: { name: string; quantity: number }[]): string {
  if (items.length === 0) return 'No lines';
  const head = items.slice(0, 2).map((i) => `${i.quantity} × ${i.name}`).join(', ');
  const rest = items.length - 2;
  return rest > 0 ? `${head} +${rest} more` : head;
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const active = (sp.status ?? 'all').toUpperCase();
  const q = (sp.q ?? '').trim();

  const statusWhere: Prisma.OrderWhereInput =
    active !== 'ALL' && (STATUSES as readonly string[]).includes(active)
      ? { status: active as OrderStatus }
      : {};

  // Ref, customer name and e-mail — the three things the office actually has
  // in hand when a customer writes in ("my order F-HH4297 / I'm Anne / ...").
  const searchWhere: Prisma.OrderWhereInput = q
    ? {
        OR: [
          { ref: { contains: q, mode: 'insensitive' } },
          { customerName: { contains: q, mode: 'insensitive' } },
          { customerEmail: { contains: q, mode: 'insensitive' } },
        ],
      }
    : {};

  const monthStart = luxMonthStart();

  const [orders, counts, totalCount, monthPaid] = await Promise.all([
    prisma.order.findMany({
      where: { ...statusWhere, ...searchWhere },
      orderBy: { placedAt: 'desc' },
      take: 300,
      include: { items: { orderBy: { position: 'asc' }, select: { name: true, quantity: true } } },
    }),
    prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.order.count(),
    // Revenue this month = what was actually paid for. SHIPPED orders were paid
    // too; REFUNDED and CANCELLED ones were not kept, so they stay out.
    prisma.order.aggregate({
      where: { status: { in: ['PAID', 'SHIPPED'] }, paidAt: { gte: monthStart } },
      _count: { _all: true },
      _sum: { totalCents: true },
    }),
  ]);

  const countFor = (key: string) =>
    key === 'ALL' ? totalCount : counts.find((c) => c.status === key)?._count._all ?? 0;

  const filtered = active !== 'ALL' || q.length > 0;

  return (
    <div>
      <PageHeader
        title="Orders"
        subtitle={`${orders.length} shown · ${totalCount} total`}
      />

      {/* Summary strip — the one number worth seeing on arrival. */}
      <Card className="mb-5">
        <div className="flex flex-wrap items-baseline gap-x-8 gap-y-3 p-4 sm:px-6">
          <div>
            <div className="text-xs uppercase tracking-wide text-neutral-500">
              Paid · {luxMonthLabel()}
            </div>
            <div className="mt-0.5 font-display text-2xl font-bold text-neutral-900 tabular-nums">
              {centsToEur(monthPaid._sum.totalCents ?? 0)}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-neutral-500">Orders</div>
            <div className="mt-0.5 font-display text-2xl font-bold text-neutral-900 tabular-nums">
              {monthPaid._count._all}
            </div>
          </div>
          <p className="text-xs text-neutral-500 basis-full sm:basis-auto sm:ml-auto sm:self-end sm:max-w-[16rem]">
            Paid and shipped orders, VAT included. Pushed in by the website shop.
          </p>
        </div>
      </Card>

      {/* Search — a plain GET form, so it works before JS and on a keyboard. */}
      <form className="mb-4 flex gap-2" role="search">
        {active !== 'ALL' && <input type="hidden" name="status" value={active} />}
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search ref, name or e-mail"
          aria-label="Search orders by reference, name or e-mail"
          className="flex-1 min-w-0 h-11 px-3 rounded-lg border border-neutral-300 bg-white text-[15px] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
        />
        <button
          type="submit"
          className="h-11 px-5 rounded-lg border border-neutral-300 bg-white text-[15px] font-medium text-neutral-700 hover:border-brand-400 hover:text-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          Search
        </button>
      </form>

      <div className="flex flex-wrap gap-2 mb-5">
        {FILTERS.map((f) => {
          const key = f.key.toUpperCase();
          const isActive = active === key;
          const params = new URLSearchParams();
          if (key !== 'ALL') params.set('status', key);
          if (q) params.set('q', q);
          const qs = params.toString();
          const href = qs ? `/orders?${qs}` : '/orders';
          return (
            <Link
              key={f.key}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'inline-flex items-center min-h-11 px-4 rounded-full text-sm border transition-colors',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                isActive
                  ? 'bg-brand-50 border-brand-300 text-brand-800 font-semibold'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-brand-300 active:bg-neutral-50',
              )}
            >
              {f.label} <span className="ml-1.5 text-xs opacity-60 tabular-nums">{countFor(key)}</span>
            </Link>
          );
        })}
      </div>

      {orders.length === 0 ? (
        <Card className="p-8 sm:p-10 text-center">
          {filtered ? (
            <>
              <p className="font-medium text-neutral-800">No matching orders</p>
              <p className="mt-1 text-sm text-neutral-500">
                Nothing here for {q ? `“${q}”` : 'this filter'}. Try another search or clear the filter.
              </p>
              <Link
                href="/orders"
                className="mt-4 inline-flex items-center min-h-11 px-5 rounded-full border border-neutral-300 text-sm font-medium text-neutral-700 hover:border-brand-400 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                Show all orders
              </Link>
            </>
          ) : (
            <>
              <p className="font-medium text-neutral-800">No orders yet</p>
              <p className="mt-1 text-sm text-neutral-500 max-w-md mx-auto">
                An order appears here the moment someone checks out in the shop on fitotech.lu —
                first as pending, then as paid once Revolut confirms the payment.
              </p>
            </>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {/* Column labels for the wide layout only — the narrow one repeats
              each value's meaning in place, so there is nothing to scroll to. */}
          <div className="hidden sm:flex items-center gap-4 px-5 py-2 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500 border-b border-neutral-200">
            <span className="w-28">Order</span>
            <span className="flex-1">Customer</span>
            <span className="w-28 text-right">Total</span>
            <span className="w-24 text-right">Placed</span>
          </div>
          <ul className="divide-y divide-neutral-200">
            {orders.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/orders/${o.ref}`}
                  className="block p-4 sm:px-5 sm:py-3.5 hover:bg-neutral-50 active:bg-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                >
                  <div className="sm:flex sm:items-center sm:gap-4">
                    <div className="sm:w-28 flex items-center gap-2 sm:block">
                      <span className="font-semibold text-neutral-900 tabular-nums">{o.ref}</span>
                      <OrderStatusBadge status={o.status} className="sm:mt-1" />
                    </div>

                    <div className="mt-1.5 sm:mt-0 sm:flex-1 min-w-0">
                      <div className="text-neutral-800 truncate">
                        {o.customerName}
                        {o.deviceName ? (
                          <span className="ml-2 inline-flex items-center rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700 align-middle">
                            {o.deviceName}
                            {o.deviceClient ? ` · ${o.deviceClient}` : ''}
                          </span>
                        ) : null}
                      </div>
                      <div className="text-xs text-neutral-500 truncate">
                        {itemsSummary(o.items)}
                      </div>
                    </div>

                    <div className="mt-2 sm:mt-0 flex items-baseline justify-between sm:block sm:w-28 sm:text-right">
                      <span className="text-xs text-neutral-500 sm:hidden">Total</span>
                      <span className="font-semibold text-neutral-900 tabular-nums">
                        {centsToEur(o.totalCents)}
                      </span>
                    </div>

                    <div className="mt-0.5 sm:mt-0 flex items-baseline justify-between sm:block sm:w-24 sm:text-right">
                      <span className="text-xs text-neutral-500 sm:hidden">Placed</span>
                      <span className="text-xs text-neutral-500 tabular-nums">
                        {fmtDateShortLux(o.placedAt)}
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
