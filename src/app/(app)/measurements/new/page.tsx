import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { MeasurementForm } from '../MeasurementForm';
import { luxDateTimeInputValue } from '@/lib/date';

export const dynamic = 'force-dynamic';

export default async function NewMeasurementPage() {
  const modules = await prisma.growModule.findMany({
    where: { active: true },
    orderBy: [{ experimental: 'asc' }, { code: 'asc' }],
    select: { id: true, code: true, experimental: true },
  });

  // Default to "now" in a format compatible with datetime-local
  const now = new Date();
  now.setSeconds(0, 0);
  const nowLocal = luxDateTimeInputValue(now);

  return (
    <div className="max-w-lg mx-auto">
      <PageHeader title="New measurement" subtitle="PH and PPM reading for a module." />
      <Card>
        <CardBody>
          <MeasurementForm modules={modules} nowLocal={nowLocal} />
        </CardBody>
      </Card>
    </div>
  );
}
