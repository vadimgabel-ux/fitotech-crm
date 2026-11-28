import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { PlantEditForm } from './PlantEditForm';

export const dynamic = 'force-dynamic';

export default async function EditPlantPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const plant = await prisma.plantType.findUnique({ where: { id } });
  if (!plant) notFound();

  return (
    <div className="max-w-md mx-auto">
      <PageHeader title="Edit plant" subtitle={plant.name} />
      <Card>
        <CardBody>
          <PlantEditForm id={plant.id} name={plant.name} category={plant.category} />
        </CardBody>
      </Card>
    </div>
  );
}
