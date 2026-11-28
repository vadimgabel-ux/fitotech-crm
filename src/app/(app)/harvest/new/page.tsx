import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { HarvestWizard } from '../HarvestWizard';
import { luxDateInputValue } from '@/lib/date';

export const dynamic = 'force-dynamic';

export default async function NewHarvestPage() {
  const [modules, shelves, plants] = await Promise.all([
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

  const today = luxDateInputValue();

  return (
    <div className="max-w-lg mx-auto">
      <PageHeader title="New harvest" subtitle="Tap through the steps." />
      <Card>
        <CardBody>
          <HarvestWizard modules={modules} shelves={shelves} plants={plants} today={today} />
        </CardBody>
      </Card>
    </div>
  );
}
