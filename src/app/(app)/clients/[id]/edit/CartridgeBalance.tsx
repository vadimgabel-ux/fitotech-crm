// Cartridge balance widget for the client edit page.
// Shows: purchased / in use / completed / stock-at-client + anomaly flag.
// Tolerance ±10% (used > purchased * 1.10  →  anomaly).

import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';

const TOLERANCE = 0.10;

export async function CartridgeBalance({ clientId }: { clientId: string }) {
  const groups = await prisma.cartridge.groupBy({
    by: ['status'],
    where: { soldToClientId: clientId },
    _count: { _all: true },
  });
  const stat = (s: string) => groups.find((g) => g.status === s)?._count._all ?? 0;
  const sold      = stat('SOLD');
  const inUse     = stat('IN_USE');
  const completed = stat('COMPLETED');
  const purchased = sold + inUse + completed;
  const used      = inUse + completed;
  const anomaly   = purchased > 0 && used > purchased * (1 + TOLERANCE);

  // Recent in-use cartridges, with crop name (most relevant for ops)
  const recentInUse = await prisma.cartridge.findMany({
    where: { soldToClientId: clientId, status: 'IN_USE' },
    orderBy: { firstSeenAt: 'desc' },
    take: 6,
    include: { plantType: { select: { name: true } } },
  });

  if (purchased === 0 && recentInUse.length === 0) {
    return (
      <Card className="mt-4">
        <CardBody>
          <div className="font-display font-semibold mb-1">🌱 Cartridges</div>
          <div className="text-sm text-gray-500">No cartridges sold yet.</div>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card className="mt-4">
      <CardBody>
        <div className="flex items-baseline justify-between mb-3">
          <div className="font-display font-semibold">🌱 Cartridges</div>
          {anomaly ? (
            <span className="text-xs font-semibold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
              ⚠ Anomaly: used {used} / purchased {purchased} (+{Math.round((used - purchased) / purchased * 100)}%)
            </span>
          ) : purchased > 0 ? (
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
              ✓ OK
            </span>
          ) : null}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <Stat label="Purchased" val={purchased} tone="text-gray-900" />
          <Stat label="In stock @ client" val={sold} tone="text-blue-700" />
          <Stat label="In use now" val={inUse} tone="text-emerald-700" />
          <Stat label="Completed" val={completed} tone="text-gray-500" />
        </div>
        {recentInUse.length > 0 && (
          <div className="mt-4">
            <div className="text-xs uppercase tracking-wide text-gray-500 font-semibold mb-1">Currently in use</div>
            <div className="flex flex-wrap gap-2">
              {recentInUse.map((c) => (
                <span key={c.id} className="text-xs bg-emerald-50 text-emerald-800 rounded-full px-2 py-0.5">
                  {c.plantType.name} <span className="text-emerald-600">#{c.arucoIdL}/{c.arucoIdR}</span>
                  {c.firstSeenDeviceId != null && <span className="text-emerald-600"> · D{c.firstSeenDeviceId} slot {c.firstSeenSlot}</span>}
                </span>
              ))}
            </div>
          </div>
        )}
        {/* A 106×15 px text link was the one target on this page a finger
            could not reliably hit (ui-guidelines §4: 44 px is the floor, and
            a text-only action is not a target). Same link, given a box. */}
        <div className="mt-3">
          <Link
            href="/admin/cartridges"
            className="inline-flex min-h-11 items-center rounded-full px-3 -mx-3 text-sm font-medium text-brand-700 active:bg-brand-50/60 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            Cartridge admin
          </Link>
        </div>
      </CardBody>
    </Card>
  );
}

function Stat({ label, val, tone }: { label: string; val: number; tone: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-gray-500 font-semibold">{label}</div>
      <div className={`text-2xl font-display font-bold mt-0.5 ${tone}`}>{val}</div>
    </div>
  );
}
