import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { ProductForm } from '../../ProductForm';
import { ToggleProductButton } from '../../ToggleProductButton';

export const dynamic = 'force-dynamic';

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const [product, plants] = await Promise.all([
    prisma.product.findUnique({ where: { id } }),
    prisma.plantType.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
  ]);

  if (!product) notFound();

  return (
    <div className="max-w-lg mx-auto">
      <PageHeader
        title={product.name}
        subtitle={product.active ? 'Active product' : 'Archived'}
        actions={<ToggleProductButton id={product.id} active={product.active} />}
      />
      <Card>
        <CardBody>
          <ProductForm
            plants={plants}
            initial={{
              id: product.id,
              name: product.name,
              sku: product.sku,
              plantTypeId: product.plantTypeId,
              packageWeightGrams: product.packageWeightGrams,
              unit: product.unit,
              defaultPriceCents: product.defaultPriceCents,
              defaultVatRate: product.defaultVatRate.toString(),
              priceIncludesVat: product.priceIncludesVat,
            }}
          />
        </CardBody>
      </Card>
    </div>
  );
}
