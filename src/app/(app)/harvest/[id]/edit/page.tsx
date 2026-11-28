import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { HarvestForm, type HarvestFormInitial } from '../../HarvestForm';
import { DeleteButton } from '../../DeleteButton';
import { luxDateInputValue } from '@/lib/date';

export const dynamic = 'force-dynamic';

export default async function EditHarvestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const [record, modules, shelves, plants] = await Promise.all([
    prisma.harvestRecord.findUnique({ where: { id } }),
    prisma.growModule.findMany({
      where: { active: true },
      orderBy: [{ experimental: 'asc' }, { code: 'asc' }],
      select: { id: true, code: true, experimental: true },
    }),
    prisma.shelf.findMany({
      where: { active: true },
      orderBy: { number: 'asc' },
      select: { id: true, moduleId: true, number: true },
    }),
    prisma.plantType.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, category: true },
    }),
  ]);

  if (!record) notFound();

  const initial: HarvestFormInitial = {
    id: record.id,
    moduleId: record.moduleId,
    shelfId: record.shelfId,
    plantTypeId: record.plantTypeId,
    weightKg: (record.weightGrams / 1000).toFixed(3),
    harvestedAt: luxDateInputValue(record.harvestedAt),
    notes: record.notes,
  };

  const today = luxDateInputValue();

  return (
    <div className="max-w-lg mx-auto">
      <PageHeader title="Edit harvest" actions={<DeleteButton id={record.id} />} />
      <Card>
        <CardBody>
          <HarvestForm
            modules={modules}
            shelves={shelves}
            plants={plants}
            today={today}
            initial={initial}
          />
        </CardBody>
      </Card>
    </div>
  );
}
