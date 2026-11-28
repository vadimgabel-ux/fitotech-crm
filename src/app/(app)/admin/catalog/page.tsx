import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { plantIcon } from '@/lib/plant-icon';
import { AddPlantForm } from './AddPlantForm';
import { AddModuleForm } from './AddModuleForm';
import { PlantToggle, ModuleToggle } from './CatalogToggle';
import { cn } from '@/lib/cn';

export const dynamic = 'force-dynamic';

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string }>;
}) {
  await requireAdmin();
  const { archived } = await searchParams;
  const showArchived = archived === '1';

  const [plants, modules] = await Promise.all([
    prisma.plantType.findMany({
      where: { active: !showArchived },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    }),
    prisma.growModule.findMany({
      where: { active: !showArchived },
      orderBy: [{ experimental: 'asc' }, { code: 'asc' }],
      include: { _count: { select: { shelves: true } } },
    }),
  ]);

  const herbs = plants.filter((p) => p.category === 'HERB');
  const micro = plants.filter((p) => p.category === 'MICROGREEN');
  const other = plants.filter((p) => p.category === 'OTHER');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catalog"
        subtitle="Plant varieties and grow modules shown in Harvest."
        actions={
          <Link
            href={showArchived ? '/admin/catalog' : '/admin/catalog?archived=1'}
            className="text-sm text-gray-600 hover:text-gray-900 border border-gray-200 rounded-full px-3 py-1.5"
          >
            {showArchived ? 'Active' : 'Archived'}
          </Link>
        }
      />

      {/* Plants */}
      <Card>
        <CardBody>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-semibold text-gray-900">
              Plant varieties ({plants.length})
            </h2>
          </div>

          {!showArchived && (
            <div className="mb-4">
              <AddPlantForm />
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-5">
            {(
              [
                ['Herbs', herbs, 'HERB'],
                ['Microgreens', micro, 'MICROGREEN'],
                ['Other', other, 'OTHER'],
              ] as const
            ).map(([label, list]) => (
              <div key={label}>
                <div className="text-xs uppercase tracking-wide text-gray-500 mb-2">
                  {label} · {list.length}
                </div>
                {list.length === 0 ? (
                  <div className="text-sm text-gray-500 italic">—</div>
                ) : (
                  <ul className="space-y-1.5">
                    {list.map((p) => (
                      <li
                        key={p.id}
                        className={cn(
                          'flex items-center justify-between gap-2 text-sm',
                          !p.active && 'opacity-60',
                        )}
                      >
                        <Link
                          href={`/admin/catalog/plants/${p.id}/edit`}
                          className="flex items-center gap-2 hover:text-brand-700 flex-1 min-w-0"
                        >
                          <span className="text-base">
                            {plantIcon(p.name, p.category)}
                          </span>
                          <span className="truncate">{p.name}</span>
                        </Link>
                        <PlantToggle id={p.id} active={p.active} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* Modules */}
      <Card>
        <CardBody>
          <h2 className="font-display font-semibold text-gray-900 mb-3">
            Modules ({modules.length})
          </h2>

          {!showArchived && (
            <div className="mb-4">
              <AddModuleForm />
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-6">
            {(
              [
                ['Main', modules.filter((m) => !m.experimental)],
                ['Experimental', modules.filter((m) => m.experimental)],
              ] as const
            ).map(([label, list]) => (
              <div key={label}>
                <div
                  className={cn(
                    'text-xs uppercase tracking-wide mb-2',
                    label === 'Experimental' ? 'text-amber-700' : 'text-gray-500',
                  )}
                >
                  {label} · {list.length}
                </div>
                {list.length === 0 ? (
                  <div className="text-sm text-gray-500 italic">—</div>
                ) : (
                  <ul className="divide-y divide-gray-100">
                    {list.map((m) => (
                      <li
                        key={m.id}
                        className={cn(
                          'flex items-center justify-between gap-2 py-2 text-sm',
                          !m.active && 'opacity-60',
                        )}
                      >
                        <Link
                          href={`/admin/catalog/modules/${m.id}/edit`}
                          className="flex-1 flex items-center gap-2 hover:text-brand-700"
                        >
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded text-xs font-medium',
                              m.experimental
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-gray-100 text-gray-700',
                            )}
                          >
                            {m.code}
                          </span>
                          <span className="text-xs text-gray-500">
                            {m._count.shelves} shelves
                          </span>
                        </Link>
                        <ModuleToggle id={m.id} active={m.active} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
