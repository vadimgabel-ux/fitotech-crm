// GET /api/external/cartridges/active-ids
// Returns the set of ArUco IDs currently "active" — i.e. used by any
// cartridge in STOCK / SOLD / IN_USE status. FitoTech caches this list
// and uses it as a whitelist to filter out CV false positives: any ID
// not in the whitelist is treated as noise and discarded BEFORE pair
// grouping, so noise can never accidentally form a pair with a real marker.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  const rows = await prisma.cartridge.findMany({
    where: { status: { in: ['STOCK', 'SOLD', 'IN_USE'] } },
    select: { arucoIdL: true, arucoIdR: true },
  });
  const set = new Set<number>();
  for (const r of rows) { set.add(r.arucoIdL); set.add(r.arucoIdR); }
  const ids = [...set].sort((a, b) => a - b);

  return NextResponse.json({ ids, count: ids.length });
}
