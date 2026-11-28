import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { MobilePrimaryAction } from '@/components/MobilePrimaryAction';
import { fmtDate, fmtTimeLux } from '@/lib/date';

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
          <Link href="/measurements/new" className="hidden md:inline-flex">
            <Button size="md">Record a measurement</Button>
          </Link>
        }
      />

      {records.length === 0 ? (
        <Card className="p-8 sm:p-10 text-center">
          <p className="text-gray-700">No measurements yet.</p>
          <p className="mt-1 mb-4 text-sm text-gray-500">
            Readings appear here as soon as someone logs a pH or PPM check.
          </p>
          <Link href="/measurements/new" className="inline-block">
            <Button size="lg">Record your first measurement</Button>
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
                      <Link href={`/measurements/${r.id}/edit`} className="block rounded hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                        {r.module.code}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-gray-700 whitespace-nowrap">
                      <span className="tabular-nums">{fmtDate(r.measuredAt)}</span>{' '}
                      <span className="text-gray-500 tabular-nums">
                        {fmtTimeLux(r.measuredAt)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {r.ph?.toString() ?? '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {r.ppm ?? '—'}
                    </td>
                    <td className="px-4 py-2.5 text-gray-600 truncate max-w-[240px]" title={r.notes ?? undefined}>{r.notes ?? ''}</td>
                    <td className="px-4 py-2.5 text-gray-500">{r.user.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="md:hidden divide-y divide-gray-100">
            {records.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/measurements/${r.id}/edit`}
                  className="block p-4 min-h-11 active:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium text-gray-900">{r.module.code}</span>
                    <span className="tabular-nums text-sm shrink-0">
                      {r.ph ? `PH ${r.ph.toString()}` : ''}
                      {r.ph && r.ppm ? ' · ' : ''}
                      {r.ppm ? `${r.ppm} PPM` : ''}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-gray-500">
                    <span className="tabular-nums">
                      {fmtDate(r.measuredAt)} {fmtTimeLux(r.measuredAt)}
                    </span>{' '}
                    · {r.user.name}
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
      <MobilePrimaryAction href="/measurements/new" label="Record a reading" />
    </div>
  );
}
