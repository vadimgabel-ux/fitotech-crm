import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { centsToEur } from '@/lib/money';
import { cn } from '@/lib/cn';

export const dynamic = 'force-dynamic';

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string }>;
}) {
  await requireAdmin();
  const { archived } = await searchParams;
  const showArchived = archived === '1';

  const products = await prisma.product.findMany({
    where: { active: !showArchived },
    orderBy: { name: 'asc' },
    include: { plantType: { select: { name: true } } },
  });

  return (
    <div>
      <PageHeader
        title="Products"
        subtitle="SKUs shown in the invoice builder."
        actions={
          <>
            <Link href={showArchived ? '/admin/products' : '/admin/products?archived=1'}>
              <Button variant="secondary" size="md">
                {showArchived ? 'Active' : 'Archived'}
              </Button>
            </Link>
            <Link href="/admin/products/new">
              <Button size="md">+ New</Button>
            </Link>
          </>
        }
      />
      <Card className="overflow-hidden">
        <ul className="divide-y divide-neutral-200">
          {products.map((p) => (
            <li key={p.id}>
              <Link
                href={`/admin/products/${p.id}/edit`}
                className={cn('block p-4 sm:p-5 hover:bg-neutral-50', !p.active && 'opacity-60')}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium text-neutral-900">{p.name}</span>
                  <span className="tabular-nums font-medium text-neutral-900">
                    {centsToEur(p.defaultPriceCents)} / {p.unit}
                  </span>
                </div>
                <div className="mt-0.5 text-sm text-neutral-500 flex flex-wrap gap-x-3">
                  {p.plantType && <span>{p.plantType.name}</span>}
                  {p.packageWeightGrams && <span>{p.packageWeightGrams} g</span>}
                  <span>VAT {p.defaultVatRate.toString()}%</span>
                  {p.sku && <span>SKU {p.sku}</span>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
