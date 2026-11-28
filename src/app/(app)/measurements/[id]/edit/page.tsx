import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { MeasurementForm, type MeasurementInitial } from '../../MeasurementForm';
import { DeleteMeasurementButton } from '../../DeleteMeasurementButton';
import { luxDateTimeInputValue } from '@/lib/date';

export const dynamic = 'force-dynamic';

export default async function EditMeasurementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [record, modules] = await Promise.all([
    prisma.measurement.findUnique({ where: { id } }),
    prisma.growModule.findMany({
      where: { active: true },
      orderBy: [{ experimental: 'asc' }, { code: 'asc' }],
      select: { id: true, code: true, experimental: true },
    }),
  ]);

  if (!record) notFound();

  const initial: MeasurementInitial = {
    id: record.id,
    moduleId: record.moduleId,
    ph: record.ph?.toString() ?? '',
    ppm: record.ppm?.toString() ?? '',
    measuredAt: luxDateTimeInputValue(record.measuredAt),
    notes: record.notes ?? '',
  };

  const now = new Date();
  now.setSeconds(0, 0);
  const nowLocal = luxDateTimeInputValue(now);

  return (
    <div className="max-w-lg mx-auto">
      <PageHeader title="Edit measurement" actions={<DeleteMeasurementButton id={record.id} />} />
      <Card>
        <CardBody>
          <MeasurementForm modules={modules} nowLocal={nowLocal} initial={initial} />
        </CardBody>
      </Card>
    </div>
  );
}
