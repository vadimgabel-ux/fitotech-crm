import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { gramsToKg } from '@/lib/money';
import { isoWeek, mondayOf, weekRangeLabel } from '@/lib/date';
import { cn } from '@/lib/cn';

export const dynamic = 'force-dynamic';

type WeekRow = { week_start: Date; total_grams: bigint; records: bigint };

const PERIODS = [
  { key: '7d', label: '7 days', days: 7 },
  { key: '30d', label: '30 days', days: 30 },
  { key: '90d', label: '90 days', days: 90 },
  { key: 'all', label: 'All time', days: null as number | null },
] as const;

function Bar({ pct }: { pct: number }) {
  return (
    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
      <div
        className="h-full bg-gradient-to-r from-brand-600 to-emerald-500 rounded-full"
        style={{ width: `${Math.max(2, pct)}%` }}
      />
    </div>
  );
}

export default async function HarvestStatsPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string }>;
}) {
  const { p: pKey = '30d' } = await searchParams;
  const period = PERIODS.find((x) => x.key === pKey) ?? PERIODS[1];

  // Weekly trend always 12 weeks
  const weekRows = await prisma.$queryRaw<WeekRow[]>`
    SELECT
      DATE_TRUNC('week', "harvestedAt")::date AS week_start,
      COALESCE(SUM("weightGrams"), 0)::bigint AS total_grams,
      COUNT(*)::bigint AS records
    FROM "HarvestRecord"
    WHERE "harvestedAt" >= (CURRENT_DATE - INTERVAL '12 weeks')
    GROUP BY week_start
    ORDER BY week_start DESC
  `;

  const currentMonday = mondayOf(new Date());
  const weekMap = new Map<string, { grams: number; records: number }>();
  for (const r of weekRows) {
    weekMap.set(r.week_start.toISOString().slice(0, 10), {
      grams: Number(r.total_grams),
      records: Number(r.records),
    });
  }
  const weeks: { monday: Date; grams: number; records: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const m = new Date(currentMonday);
    m.setDate(m.getDate() - 7 * i);
    const key = m.toISOString().slice(0, 10);
    const v = weekMap.get(key) ?? { grams: 0, records: 0 };
    weeks.push({ monday: m, grams: v.grams, records: v.records });
  }

  const thisWeek = weeks[0];
  const lastWeek = weeks[1];
  const maxWeek = Math.max(1, ...weeks.map((w) => w.grams));

  // Build scoped filter
  const scope: Prisma.HarvestRecordWhereInput = {};
  if (period.days !== null) {
    const since = new Date();
    since.setDate(since.getDate() - period.days);
    scope.harvestedAt = { gte: since };
  }

  const [modAgg, shelfAgg, scopeTotal] = await Promise.all([
    prisma.harvestRecord.groupBy({
      by: ['moduleId'],
      where: scope,
      _sum: { weightGrams: true },
      _count: { _all: true },
      orderBy: { _sum: { weightGrams: 'desc' } },
    }),
    prisma.harvestRecord.groupBy({
      by: ['shelfId'],
      where: scope,
      _sum: { weightGrams: true },
      _count: { _all: true },
      orderBy: { _sum: { weightGrams: 'desc' } },
      take: 10,
    }),
    prisma.harvestRecord.aggregate({
      where: scope,
      _sum: { weightGrams: true },
      _count: { _all: true },
    }),
  ]);

  const moduleList = await prisma.growModule.findMany({
    where: { id: { in: modAgg.map((m) => m.moduleId) } },
    select: { id: true, code: true },
  });
  const moduleCode = Object.fromEntries(moduleList.map((m) => [m.id, m.code]));
  const topModules = modAgg.map((m) => ({
    code: moduleCode[m.moduleId] ?? '—',
    grams: m._sum.weightGrams ?? 0,
    records: m._count._all,
  }));
  const maxModule = Math.max(1, ...topModules.map((m) => m.grams));

  const shelfList = await prisma.shelf.findMany({
    where: { id: { in: shelfAgg.map((s) => s.shelfId) } },
    select: { id: true, number: true, module: { select: { code: true } } },
  });
  const shelfInfo = Object.fromEntries(
    shelfList.map((s) => [s.id, `${s.module.code} · Shelf ${s.number}`]),
  );
  const topShelves = shelfAgg.map((s) => ({
    label: shelfInfo[s.shelfId] ?? '—',
    grams: s._sum.weightGrams ?? 0,
    records: s._count._all,
  }));
  const maxShelf = Math.max(1, ...topShelves.map((s) => s.grams));

  const delta =
    lastWeek.grams > 0 ? ((thisWeek.grams - lastWeek.grams) / lastWeek.grams) * 100 : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Harvest stats"
        actions={
          <Link href="/harvest">
            <Button variant="secondary" size="md">
              Back
            </Button>
          </Link>
        }
      />

      {/* This week */}
      <Card>
        <CardBody>
          <div className="text-sm text-gray-500">
            This week (W{isoWeek(thisWeek.monday)} · {weekRangeLabel(thisWeek.monday)})
          </div>
          <div className="mt-1 flex items-baseline gap-3">
            <div className="font-display text-4xl font-bold text-gray-900 tabular-nums">
              {gramsToKg(thisWeek.grams)}
            </div>
            {delta !== null && (
              <div className={delta >= 0 ? 'text-sm text-brand-700' : 'text-sm text-red-600'}>
                {delta >= 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(0)}% vs last week
              </div>
            )}
          </div>
          <div className="mt-1 text-xs text-gray-500">
            {thisWeek.records} record{thisWeek.records === 1 ? '' : 's'}
          </div>
        </CardBody>
      </Card>

      {/* 12-week trend */}
      <Card>
        <CardBody>
          <h2 className="font-display font-semibold text-gray-900 mb-4">Last 12 weeks</h2>
          <ul className="space-y-2.5">
            {weeks.map((w) => (
              <li key={w.monday.toISOString()} className="flex items-center gap-3 text-sm">
                <span className="w-10 text-gray-500 shrink-0 tabular-nums">
                  W{isoWeek(w.monday)}
                </span>
                <span className="w-28 text-xs text-gray-500 shrink-0 hidden sm:inline">
                  {weekRangeLabel(w.monday)}
                </span>
                <span className="flex-1">
                  <Bar pct={(w.grams / maxWeek) * 100} />
                </span>
                <span className="w-24 text-right tabular-nums shrink-0">
                  {gramsToKg(w.grams)}
                </span>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>

      {/* Top modules / shelves — period-scoped */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display font-semibold text-lg text-gray-900">
          Top by period · {gramsToKg(scopeTotal._sum.weightGrams ?? 0)}
        </h2>
        <div className="flex gap-1 bg-white border border-gray-200 rounded-full p-1">
          {PERIODS.map((p) => (
            <Link
              key={p.key}
              href={`/harvest/stats?p=${p.key}`}
              className={cn(
                'px-3 py-1 text-xs font-medium rounded-full transition-colors',
                p.key === period.key
                  ? 'bg-gradient-to-r from-brand-600 to-emerald-500 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900',
              )}
            >
              {p.label}
            </Link>
          ))}
        </div>
      </div>

      <Card>
        <CardBody>
          <h3 className="font-display font-semibold text-gray-900 mb-4">Modules</h3>
          {topModules.length === 0 ? (
            <p className="text-sm text-gray-500">No data for this period.</p>
          ) : (
            <ul className="space-y-2.5">
              {topModules.map((m) => (
                <li key={m.code} className="flex items-center gap-3 text-sm">
                  <span className="w-16 font-medium shrink-0">{m.code}</span>
                  <span className="flex-1">
                    <Bar pct={(m.grams / maxModule) * 100} />
                  </span>
                  <span className="w-24 text-right tabular-nums shrink-0">
                    {gramsToKg(m.grams)}
                  </span>
                  <span className="w-14 text-right text-xs text-gray-500 shrink-0 hidden sm:inline">
                    {m.records} rec
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h3 className="font-display font-semibold text-gray-900 mb-4">Top 10 shelves</h3>
          {topShelves.length === 0 ? (
            <p className="text-sm text-gray-500">No data for this period.</p>
          ) : (
            <ul className="space-y-2.5">
              {topShelves.map((s) => (
                <li key={s.label} className="flex items-center gap-3 text-sm">
                  <span className="w-28 font-medium shrink-0">{s.label}</span>
                  <span className="flex-1">
                    <Bar pct={(s.grams / maxShelf) * 100} />
                  </span>
                  <span className="w-24 text-right tabular-nums shrink-0">
                    {gramsToKg(s.grams)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
