import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { MeasurementForm, type MeasurementInitial } from '../../MeasurementForm';
import { DeleteMeasurementButton } from '../../DeleteMeasurementButton';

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
    measuredAt: record.measuredAt.toISOString().slice(0, 16),
    notes: record.notes ?? '',
  };

  const now = new Date();
  now.setSeconds(0, 0);
  const nowLocal = now.toISOString().slice(0, 16);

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
