import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { ModuleEditForm } from './ModuleEditForm';
import { DeleteModuleButton } from './DeleteModuleButton';

export const dynamic = 'force-dynamic';

export default async function EditModulePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const mod = await prisma.growModule.findUnique({
    where: { id },
    include: { _count: { select: { shelves: true, harvests: true, measurements: true } } },
  });
  if (!mod) notFound();

  return (
    <div className="max-w-md mx-auto space-y-4">
      <PageHeader
        title={`Edit ${mod.code}`}
        subtitle={`${mod._count.shelves} shelves · ${mod._count.harvests} harvest · ${mod._count.measurements} measurements`}
      />
      <Card>
        <CardBody>
          <ModuleEditForm id={mod.id} code={mod.code} experimental={mod.experimental} />
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h2 className="font-display font-semibold text-gray-900 mb-2">Danger zone</h2>
          <p className="text-sm text-gray-500 mb-4">
            Delete removes the module and its shelves completely. Only allowed when no harvest or
            measurement records reference it — otherwise use Archive.
          </p>
          <DeleteModuleButton
            id={mod.id}
            code={mod.code}
            harvestCount={mod._count.harvests}
            measurementCount={mod._count.measurements}
          />
        </CardBody>
      </Card>
    </div>
  );
}
