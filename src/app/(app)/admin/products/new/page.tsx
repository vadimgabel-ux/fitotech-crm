import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { ProductForm } from '../ProductForm';

export const dynamic = 'force-dynamic';

export default async function NewProductPage() {
  await requireAdmin();
  const plants = await prisma.plantType.findMany({
    where: { active: true },
    orderBy: { name: 'asc' },
    select: { id: true, name: true },
  });

  return (
    <div className="max-w-lg mx-auto">
      <PageHeader title="New product" />
      <Card>
        <CardBody>
          <ProductForm plants={plants} />
        </CardBody>
      </Card>
    </div>
  );
}
