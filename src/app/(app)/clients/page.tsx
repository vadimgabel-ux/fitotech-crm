import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { centsToEur } from '@/lib/money';
import { fmtDateShortLux } from '@/lib/date';
import { clientOrderTotalsFor } from '@/lib/order-client';

export const dynamic = 'force-dynamic';

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string }>;
}) {
  const { archived } = await searchParams;
  const showArchived = archived === '1';

  const clients = await prisma.client.findMany({
    where: { active: !showArchived },
    orderBy: { name: 'asc' },
    include: { _count: { select: { invoices: true } } },
  });

  // Webshop figures for the whole page in one query — a per-row aggregate here
  // would be one query per client on every visit.
  const orderTotals = await clientOrderTotalsFor(prisma, clients.map((c) => c.id));

  return (
    <div>
      <PageHeader
        title="Clients"
        subtitle={`${clients.length} ${showArchived ? 'archived' : 'active'}`}
        actions={
          <>
            <Link href={showArchived ? '/clients' : '/clients?archived=1'}>
              <Button variant="secondary" size="md">
                {showArchived ? 'Active' : 'Archived'}
              </Button>
            </Link>
            <Link href="/clients/new">
              <Button size="md">+ New</Button>
            </Link>
          </>
        }
      />

      {clients.length === 0 ? (
        <Card className="p-10 text-center text-neutral-500">
          <p className="mb-4">No {showArchived ? 'archived' : 'active'} clients.</p>
          {!showArchived && (
            <Link href="/clients/new">
              <Button>Add your first client</Button>
            </Link>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-neutral-200">
            {clients.map((c) => {
              const t = orderTotals.get(c.id);
              return (
                <li key={c.id}>
                  <Link
                    href={`/clients/${c.id}/edit`}
                    className="block p-4 sm:p-5 min-h-11 hover:bg-neutral-50 active:bg-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-medium text-neutral-900">{c.name}</span>
                      <span className="text-xs text-neutral-500 tabular-nums">
                        {c._count.invoices} invoice{c._count.invoices === 1 ? '' : 's'}
                        {t ? ` · ${t.paidCount} order${t.paidCount === 1 ? '' : 's'}` : ''}
                      </span>
                    </div>
                    <div className="mt-1 text-sm text-neutral-500 flex flex-wrap gap-x-3">
                      {c.vatNumber && <span>{c.vatNumber}</span>}
                      {(c.city || c.postalCode) && (
                        <span>
                          {[c.postalCode, c.city].filter(Boolean).join(' ')}
                        </span>
                      )}
                      {c.email && <span>{c.email}</span>}
                    </div>
                    {/* Webshop lifetime, only for the clients who have one —
                        two facts, so the row does not turn into a paragraph. */}
                    {t && (
                      <div className="mt-1 text-sm text-neutral-700 tabular-nums">
                        {centsToEur(t.paidCents)} paid
                        {t.lastOrderAt ? ` · last order ${fmtDateShortLux(t.lastOrderAt)}` : ''}
                      </div>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
