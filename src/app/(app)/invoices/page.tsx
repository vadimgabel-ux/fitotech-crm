import Link from 'next/link';
import { InvoiceStatus } from '@prisma/client';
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
import { effectiveStatus } from '@/lib/invoice-status';

export const dynamic = 'force-dynamic';

const FILTERS: { key: string; label: string; status?: InvoiceStatus; overdueOnly?: boolean }[] = [
  { key: 'all', label: 'All' },
  { key: 'draft', label: 'Draft', status: InvoiceStatus.DRAFT },
  { key: 'sent', label: 'Sent', status: InvoiceStatus.SENT },
  { key: 'overdue', label: 'Overdue', overdueOnly: true },
  { key: 'paid', label: 'Paid', status: InvoiceStatus.PAID },
];

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ f?: string }>;
}) {
  const user = await requireUser();
  const isAdmin = user.role === 'ADMIN';
  const { f = 'all' } = await searchParams;
  const filter = FILTERS.find((x) => x.key === f) ?? FILTERS[0];

  const where = filter.overdueOnly
    ? { status: InvoiceStatus.SENT, dueAt: { lt: new Date() } }
    : filter.status
      ? { status: filter.status }
      : {};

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
            {invoices.map((inv) => (
              <li key={inv.id}>
                <Link
                  href={`/invoices/${inv.id}`}
                  className="block p-4 sm:p-5 hover:bg-neutral-50"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-medium text-gray-900">{inv.number}</span>
                      <StatusBadge status={effectiveStatus(inv)} />
                    </div>
                    <span className="tabular-nums font-medium text-gray-900 shrink-0">
                      {centsToEur(inv.totalCents)}
                    </span>
                  </div>
                  <div className="mt-1 text-sm text-gray-600 flex flex-wrap gap-x-3">
                    <span>{inv.client.name}</span>
                    <span className="text-gray-500">·</span>
                    <span className="text-gray-500">{fmtDate(inv.issuedAt)}</span>
                    {inv.dueAt && (
                      <>
                        <span className="text-gray-500">·</span>
                        <span className="text-gray-500">due {fmtDate(inv.dueAt)}</span>
                      </>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <MobilePrimaryAction href="/invoices/new" label="New invoice" />
    </div>
  );
}
