// GET /api/external/clients/:crmId/balance
// Reconciliation: how many cartridges purchased vs how many actually used.
// Drives the anti-counterfeit alert (anomaly = used > purchased * 1.10).

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';

export const runtime = 'nodejs';

const TOLERANCE = 0.10; // ±10% per business decision

export async function GET(req: Request, ctx: { params: Promise<{ crmId: string }> }) {
  const fail = requireExternalToken(req);
  if (fail) return fail;
  const { crmId } = await ctx.params;

  const client = await prisma.client.findUnique({
    where: { id: crmId },
    select: { id: true, name: true, email: true },
  });
  if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

  const groups = await prisma.cartridge.groupBy({
    by: ['status'],
    where: { soldToClientId: client.id },
    _count: { _all: true },
  });
  const stat = (s: string) => groups.find((g) => g.status === s)?._count._all ?? 0;
  const sold      = stat('SOLD');
  const inUse     = stat('IN_USE');
  const completed = stat('COMPLETED');
  const recalled  = stat('RECALLED');
  const purchased = sold + inUse + completed; // SOLD includes future use, IN_USE+COMPLETED = past
  const used      = inUse + completed;

  const ratio = purchased > 0 ? used / purchased : 0;
  // Anomaly when actual usage exceeds what was billed by more than tolerance
  // (used - purchased) / purchased > TOLERANCE  →  used > purchased * (1 + TOLERANCE)
  const anomaly = purchased > 0 && used > purchased * (1 + TOLERANCE);

  return NextResponse.json({
    client,
    purchased,
    inUse,
    completed,
    stockAtClient: sold,
    recalled,
    usageRatio: Math.round(ratio * 100) / 100,
    tolerancePct: TOLERANCE * 100,
    anomaly,
  });
}
