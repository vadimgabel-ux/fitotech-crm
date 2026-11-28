import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { MobilePrimaryAction } from '@/components/MobilePrimaryAction';
import { gramsToKg } from '@/lib/money';
import { fmtDate } from '@/lib/date';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';

export const dynamic = 'force-dynamic';

type Search = {
  m?: string;
  p?: string;
  from?: string;
  to?: string;
};

export default async function HarvestPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const sp = await searchParams;

  const where: Prisma.HarvestRecordWhereInput = {};
  if (sp.m) where.moduleId = sp.m;
  if (sp.p) where.plantTypeId = sp.p;
  if (sp.from || sp.to) {
    where.harvestedAt = {};
    if (sp.from) where.harvestedAt.gte = new Date(sp.from);
    if (sp.to) {
      const end = new Date(sp.to);
      end.setHours(23, 59, 59, 999);
      where.harvestedAt.lte = end;
    }
  }

  const [records, modules, plants] = await Promise.all([
    prisma.harvestRecord.findMany({
      where,
      orderBy: [{ harvestedAt: 'desc' }, { createdAt: 'desc' }],
      take: 200,
      include: {
        module: { select: { code: true } },
        shelf: { select: { number: true } },
        plantType: { select: { name: true } },
        user: { select: { name: true } },
      },
    }),
    prisma.growModule.findMany({
      where: { active: true },
      orderBy: [{ experimental: 'asc' }, { code: 'asc' }],
      select: { id: true, code: true },
    }),
    prisma.plantType.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
  ]);

  const totalGrams = records.reduce((sum, r) => sum + r.weightGrams, 0);
  const hasFilters = Boolean(sp.m || sp.p || sp.from || sp.to);

  return (
    <div>
      <PageHeader
        title="Harvest"
        subtitle={`${records.length} record${records.length === 1 ? '' : 's'} — ${gramsToKg(totalGrams)} total${hasFilters ? ' (filtered)' : ''}`}
        actions={
          <>
            <Link href="/harvest/stats">
              <Button variant="secondary" size="md">
                Stats
              </Button>
            </Link>
            <Link href="/harvest/new" className="hidden md:inline-flex">
              <Button size="md">+ New</Button>
            </Link>
          </>
        }
      />

      {/* Filters */}
      <Card className="mb-5">
        <CardBody className="p-3 sm:p-4">
          <form method="get" className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4 items-end">
            <div>
              <Label htmlFor="filter-module" className="sr-only">Module</Label>
            <Select
              id="filter-module"
              name="m"
              defaultValue={sp.m ?? ''}
              className="text-sm"
            >
              <option value="">All modules</option>
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.code}
                </option>
              ))}
            </Select>
            </div>
            <div>
              <Label htmlFor="filter-plant" className="sr-only">Plant</Label>
            <Select
              id="filter-plant"
              name="p"
              defaultValue={sp.p ?? ''}
              className="text-sm"
            >
              <option value="">All plants</option>
              {plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            </div>
            {/* type="date" renders no placeholder, so "From" and "To" only
                existed as attributes nobody ever saw. (§6, M22) */}
            <div>
              <Label htmlFor="filter-from">From</Label>
              <Input
                id="filter-from"
                type="date"
                name="from"
                defaultValue={sp.from ?? ''}
                className="text-sm tabular-nums"
              />
            </div>
            <div>
              <Label htmlFor="filter-to">To</Label>
              <Input
                id="filter-to"
                type="date"
                name="to"
                defaultValue={sp.to ?? ''}
                className="text-sm tabular-nums"
              />
            </div>
            <div className="col-span-2 sm:col-span-1 flex gap-2">
              <button
                type="submit"
                className="flex-1 min-h-11 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
              >
                Apply
              </button>
              {hasFilters && (
                <Link
                  href="/harvest"
                  className="min-h-11 inline-flex items-center px-4 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                >
                  Clear
                </Link>
              )}
            </div>
          </form>
        </CardBody>
      </Card>

      {records.length === 0 ? (
        <Card className="p-10 text-center text-gray-500">
          <p className="mb-4">
            {hasFilters ? 'No records match your filters.' : 'No harvest records yet.'}
          </p>
          <Link href="/harvest/new">
            <Button>Record your first harvest</Button>
          </Link>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden md:block">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600 text-left">
                <tr>
                  <th className="px-4 py-2 font-medium">Plant · Module</th>
                  <th className="px-4 py-2 font-medium">Shelf</th>
                  <th className="px-4 py-2 font-medium">Date</th>
                  <th className="px-4 py-2 font-medium text-right">Weight</th>
                  <th className="px-4 py-2 font-medium">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2.5 font-medium text-gray-900">
                      <Link
                        href={`/harvest/${r.id}/edit`}
                        className="block hover:text-brand-700"
                      >
                        {r.plantType.name} · {r.module.code}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">Shelf {r.shelf.number}</td>
                    <td className="px-4 py-2.5 text-gray-700 whitespace-nowrap">
                      {fmtDate(r.harvestedAt)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {gramsToKg(r.weightGrams)}
                    </td>
                    <td className="px-4 py-2.5 text-gray-500">{r.user.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="md:hidden divide-y divide-gray-100">
            {records.map((r) => (
              <li key={r.id}>
                <Link href={`/harvest/${r.id}/edit`} className="block p-4 active:bg-gray-50">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium text-gray-900">
                      {r.plantType.name} · {r.module.code}
                    </span>
                    <span className="tabular-nums font-medium shrink-0">
                      {gramsToKg(r.weightGrams)}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-gray-500">
                    Shelf {r.shelf.number} · {fmtDate(r.harvestedAt)} · {r.user.name}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <MobilePrimaryAction href="/harvest/new" label="Record a harvest" />
    </div>
  );
}
