import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { MobilePrimaryAction } from '@/components/MobilePrimaryAction';
import { centsToEur } from '@/lib/money';
import { fmtDate } from '@/lib/date';
import { StatusBadge } from './StatusBadge';
import { cn } from '@/lib/cn';
import {
  CANCELLED_WHERE,
  PAID_WHERE,
  UNPAID_WHERE,
  invoiceState,
  overdueWhere,
} from '@/lib/invoice-status';
import { QuickPaidButton } from './StatusActions';

export const dynamic = 'force-dynamic';

const FILTERS: { key: string; label: string; where: (now: Date) => Prisma.InvoiceWhereInput }[] = [
  { key: 'all', label: 'All', where: () => ({}) },
  { key: 'unpaid', label: 'Not paid', where: () => UNPAID_WHERE },
  { key: 'overdue', label: 'Overdue', where: overdueWhere },
  { key: 'paid', label: 'Paid', where: () => PAID_WHERE },
  { key: 'cancelled', label: 'Cancelled', where: () => CANCELLED_WHERE },
];

// Links that were shared when "Draft" and "Sent" were stages. Neither exists
// now; both meant "not paid yet", so that is where they go.
const LEGACY_FILTERS = new Set(['draft', 'sent']);

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ f?: string }>;
}) {
  const user = await requireUser();
  const isAdmin = user.role === 'ADMIN';
  const { f = 'all' } = await searchParams;
  if (LEGACY_FILTERS.has(f)) redirect('/invoices?f=unpaid');
  const filter = FILTERS.find((x) => x.key === f) ?? FILTERS[0];
  const now = new Date();
  const where = filter.where(now);

  const invoices = await prisma.invoice.findMany({
    where,
    orderBy: [{ sequence: 'desc' }],
    take: 200,
    include: { client: { select: { name: true } } },
  });

  const totalCents = invoices.reduce((s, i) => s + i.totalCents, 0);

  return (
    <div>
      <PageHeader
        title="Invoices"
        subtitle={
          isAdmin
            ? `${invoices.length} invoice${invoices.length === 1 ? '' : 's'} — ${centsToEur(totalCents)} total`
            : `${invoices.length} invoice${invoices.length === 1 ? '' : 's'}`
        }
        actions={
          <>
            {isAdmin && (
              <a href="/invoices/export.csv" className="no-underline">
                <Button variant="secondary" size="md">
                  Export CSV
                </Button>
              </a>
            )}
            <Link href="/invoices/new" className="hidden md:inline-flex">
              <Button size="md">+ New</Button>
            </Link>
          </>
        }
      />

      <div className="mb-4 flex gap-2 overflow-x-auto">
        {FILTERS.map((fi) => (
          <Link
            key={fi.key}
            href={fi.key === 'all' ? '/invoices' : `/invoices?f=${fi.key}`}
            aria-current={fi.key === filter.key ? 'page' : undefined}
            className={cn(
              'inline-flex items-center min-h-11 px-4 rounded-full text-sm font-medium shrink-0 border',
              'motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
              fi.key === filter.key
                ? 'bg-brand-700 text-white border-brand-700'
                : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50',
            )}
          >
            {fi.label}
          </Link>
        ))}
      </div>

      {invoices.length === 0 ? (
        <Card className="p-10 text-center text-neutral-500">
          <p className="mb-4">No invoices yet.</p>
          <Link href="/invoices/new" className="inline-block">
            <Button>Create your first invoice</Button>
          </Link>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-neutral-200">
            {invoices.map((inv) => {
              const state = invoiceState(inv, now);
              return (
              <li key={inv.id} className="flex flex-col sm:flex-row sm:items-center">
                <Link
                  href={`/invoices/${inv.id}`}
                  className="block flex-1 min-w-0 p-4 sm:p-5 hover:bg-neutral-50"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-medium text-gray-900">{inv.number}</span>
                      <StatusBadge status={state} />
                    </div>
                    <span className="tabular-nums font-medium text-gray-900 shrink-0">
                      {centsToEur(inv.totalCents)}
                    </span>
                  </div>
                  <div className="mt-1 text-sm text-gray-600 flex flex-wrap gap-x-3">
                    <span>{inv.client.name}</span>
                    <span className="text-gray-500">·</span>
                    <span className="text-gray-500">{fmtDate(inv.issuedAt)}</span>
                    {state === 'PAID' && inv.paidAt ? (
                      <>
                        <span className="text-gray-500">·</span>
                        <span className="text-gray-500">paid {fmtDate(inv.paidAt)}</span>
                      </>
                    ) : (
                      inv.dueAt && (
                        <>
                          <span className="text-gray-500">·</span>
                          <span className="text-gray-500">due {fmtDate(inv.dueAt)}</span>
                        </>
                      )
                    )}
                  </div>
                </Link>
                {(state === 'NOT_PAID' || state === 'OVERDUE') && (
                  <div className="px-4 pb-4 sm:p-5 sm:pl-0 shrink-0">
                    <QuickPaidButton id={inv.id} number={inv.number} />
                  </div>
                )}
              </li>
              );
            })}
          </ul>
        </Card>
      )}
      <MobilePrimaryAction href="/invoices/new" label="New invoice" />
    </div>
  );
}
