import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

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
            {clients.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/clients/${c.id}/edit`}
                  className="block p-4 sm:p-5 hover:bg-neutral-50 active:bg-neutral-50"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium text-neutral-900">{c.name}</span>
                    <span className="text-xs text-neutral-500">
                      {c._count.invoices} invoice{c._count.invoices === 1 ? '' : 's'}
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
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
