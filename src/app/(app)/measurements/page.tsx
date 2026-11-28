import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { fmtDate } from '@/lib/date';

export const dynamic = 'force-dynamic';

export default async function MeasurementsPage() {
  const records = await prisma.measurement.findMany({
    orderBy: [{ measuredAt: 'desc' }],
    take: 100,
    include: {
      module: { select: { code: true } },
      user: { select: { name: true } },
    },
  });

  return (
    <div>
      <PageHeader
        title="Measurements"
        subtitle={`${records.length} recent reading${records.length === 1 ? '' : 's'}`}
        actions={
          <Link href="/measurements/new">
            <Button size="md">+ New</Button>
          </Link>
        }
      />

      {records.length === 0 ? (
        <Card className="p-10 text-center text-gray-500">
          <p className="mb-4">No measurements yet.</p>
          <Link href="/measurements/new">
            <Button>Record first measurement</Button>
          </Link>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden md:block">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600 text-left">
                <tr>
                  <th className="px-4 py-2 font-medium">Module</th>
                  <th className="px-4 py-2 font-medium">When</th>
                  <th className="px-4 py-2 font-medium text-right">PH</th>
                  <th className="px-4 py-2 font-medium text-right">PPM</th>
                  <th className="px-4 py-2 font-medium">Notes</th>
                  <th className="px-4 py-2 font-medium">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2.5 font-medium text-gray-900">
                      <Link href={`/measurements/${r.id}/edit`} className="block hover:text-brand-700">
                        {r.module.code}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-gray-700 whitespace-nowrap">
                      {fmtDate(r.measuredAt)}{' '}
                      <span className="text-gray-400">
                        {r.measuredAt.toISOString().slice(11, 16)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {r.ph?.toString() ?? '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {r.ppm ?? '—'}
                    </td>
                    <td className="px-4 py-2.5 text-gray-500 truncate max-w-[240px]">{r.notes ?? ''}</td>
                    <td className="px-4 py-2.5 text-gray-500">{r.user.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="md:hidden divide-y divide-gray-100">
            {records.map((r) => (
              <li key={r.id}>
                <Link href={`/measurements/${r.id}/edit`} className="block p-4 active:bg-gray-50">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium text-gray-900">{r.module.code}</span>
                    <span className="tabular-nums text-sm shrink-0">
                      {r.ph ? `PH ${r.ph.toString()}` : ''}
                      {r.ph && r.ppm ? ' · ' : ''}
                      {r.ppm ? `${r.ppm} PPM` : ''}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-gray-500">
                    {fmtDate(r.measuredAt)} {r.measuredAt.toISOString().slice(11, 16)} · {r.user.name}
                  </div>
                  {r.notes && (
                    <div className="mt-1 text-xs text-gray-600 italic">{r.notes}</div>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
