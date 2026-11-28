// POST /api/external/admin/expire-cartridges
// Daily cron called from FitoTech server (which has node-cron). Marks cartridges
// past their 60-day shelf life as EXPIRED, freeing their ArUco pair for reuse.
//
// Safe to call multiple times; idempotent.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  const result = await prisma.cartridge.updateMany({
    where: {
      status: { in: ['STOCK', 'SOLD'] },
      expiresAt: { lt: new Date() },
    },
    data: { status: 'EXPIRED' },
  });

  console.log(`[CRON] expire-cartridges: ${result.count} cartridges marked EXPIRED`);
  return NextResponse.json({ ok: true, expired: result.count });
}
