import Link from 'next/link';
import { InvoiceStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { centsToEur, gramsToKg } from '@/lib/money';
import { fmtDate, mondayOf, isoWeek } from '@/lib/date';
import { StatusBadge } from '../invoices/StatusBadge';
import { effectiveStatus } from '@/lib/invoice-status';
import { OutreachTodoPanel } from './OutreachTodoPanel';

export const dynamic = 'force-dynamic';

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card>
      <CardBody className="p-5">
        <div className="text-xs uppercase tracking-wide text-gray-500">{label}</div>
        <div className="mt-2 font-display text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
          {value}
        </div>
        {hint && <div className="text-xs text-gray-500 mt-1">{hint}</div>}
      </CardBody>
    </Card>
  );
}

export default async function DashboardPage() {
  const user = await requireUser();
  const isAdmin = user.role === 'ADMIN';

  const now = new Date();
  const weekStart = mondayOf(now);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const notCancelled = { status: { not: InvoiceStatus.CANCELLED } };

  const [weekHarvest, monthHarvest, recentHarvest, weekInvoiced, monthInvoiced, recentInvoices] =
    await Promise.all([
      prisma.harvestRecord.aggregate({
        where: { harvestedAt: { gte: weekStart } },
        _sum: { weightGrams: true },
        _count: { _all: true },
      }),
      prisma.harvestRecord.aggregate({
        where: { harvestedAt: { gte: monthStart } },
        _sum: { weightGrams: true },
      }),
      prisma.harvestRecord.findMany({
        orderBy: [{ harvestedAt: 'desc' }, { createdAt: 'desc' }],
        take: 5,
        include: {
          module: { select: { code: true } },
          shelf: { select: { number: true } },
          plantType: { select: { name: true } },
        },
      }),
      prisma.invoice.aggregate({
        where: { ...notCancelled, issuedAt: { gte: weekStart } },
        _sum: { totalCents: true },
        _count: { _all: true },
      }),
      prisma.invoice.aggregate({
        where: { ...notCancelled, issuedAt: { gte: monthStart } },
        _sum: { totalCents: true },
        _count: { _all: true },
      }),
      prisma.invoice.findMany({
        orderBy: [{ sequence: 'desc' }],
        take: 5,
        include: { client: { select: { name: true } } },
      }),
    ]);

  return (
    <div>
      <PageHeader
        title={`Hi ${user.name.split(' ')[0]}`}
        accent
        subtitle="Here is how things look today."
      />

      {isAdmin && <OutreachTodoPanel />}

      <section className="mb-6">
        <h2 className="text-xs uppercase tracking-wide text-gray-500 mb-2">Harvest</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <Stat
            label="This week"
            value={gramsToKg(weekHarvest._sum.weightGrams ?? 0)}
            hint={`W${isoWeek(weekStart)} · ${weekHarvest._count._all} records`}
          />
          <Stat
            label="This month"
            value={gramsToKg(monthHarvest._sum.weightGrams ?? 0)}
          />
        </div>
      </section>

      {isAdmin && (
        <section className="mb-6">
          <h2 className="text-xs uppercase tracking-wide text-gray-500 mb-2">Invoiced</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <Stat
              label="This week"
              value={centsToEur(weekInvoiced._sum.totalCents ?? 0)}
              hint={`${weekInvoiced._count._all} invoice${weekInvoiced._count._all === 1 ? '' : 's'}`}
            />
            <Stat
              label="This month"
              value={centsToEur(monthInvoiced._sum.totalCents ?? 0)}
              hint={`${monthInvoiced._count._all} invoice${monthInvoiced._count._all === 1 ? '' : 's'}`}
            />
          </div>
        </section>
      )}

      <div className={isAdmin ? 'grid lg:grid-cols-2 gap-6' : ''}>
        <Card>
          <CardBody>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-gray-900">Recent harvest</h2>
              <Link
                href="/harvest"
                className="inline-flex items-center min-h-11 px-2 -mr-2 rounded text-sm text-brand-700 hover:text-brand-800 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
              >
                See all →
              </Link>
            </div>
            {recentHarvest.length === 0 ? (
              <p className="text-sm text-gray-500">No records yet.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {recentHarvest.map((r) => (
                  <li key={r.id} className="py-2.5 flex items-center justify-between text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-gray-900">
                        {r.plantType.name} · {r.module.code}
                      </div>
                      <div className="text-xs text-gray-500">
                        Shelf {r.shelf.number} · {fmtDate(r.harvestedAt)}
                      </div>
                    </div>
                    <div className="tabular-nums font-medium">{gramsToKg(r.weightGrams)}</div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        {isAdmin && (
          <Card>
            <CardBody>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display font-semibold text-gray-900">Recent invoices</h2>
                <Link
                  href="/invoices"
                  className="inline-flex items-center min-h-11 px-2 -mr-2 rounded text-sm text-brand-700 hover:text-brand-800 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                >
                  See all →
                </Link>
              </div>
              {recentInvoices.length === 0 ? (
                <p className="text-sm text-gray-500">No invoices yet.</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {recentInvoices.map((inv) => (
                    <li key={inv.id}>
                      <Link
                        href={`/invoices/${inv.id}`}
                        className="py-2.5 min-h-11 flex items-center justify-between text-sm hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-inset"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{inv.number}</span>
                            <StatusBadge status={effectiveStatus(inv)} />
                          </div>
                          <div className="text-xs text-gray-500">{inv.client.name}</div>
                        </div>
                        <div className="tabular-nums font-medium">{centsToEur(inv.totalCents)}</div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
