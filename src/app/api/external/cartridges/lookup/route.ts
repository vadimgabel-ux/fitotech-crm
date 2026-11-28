// POST /api/external/cartridges/lookup
// Body: { arucoId: number }
// Read-only lookup. Used by FitoTech right after the camera detects a marker.
// Does NOT mutate state — separate `usage` endpoint marks IN_USE.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  let body: { arucoIdL?: number; arucoIdR?: number };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const L = Number(body.arucoIdL);
  const R = Number(body.arucoIdR);
  if (!Number.isInteger(L) || L < 0 || L > 999) {
    return NextResponse.json({ error: 'arucoIdL must be integer 0..999' }, { status: 400 });
  }
  if (!Number.isInteger(R) || R < 0 || R > 999) {
    return NextResponse.json({ error: 'arucoIdR must be integer 0..999' }, { status: 400 });
  }

  const cartridge = await prisma.cartridge.findUnique({
    where: { arucoIdL_arucoIdR: { arucoIdL: L, arucoIdR: R } },
    include: {
      plantType: { select: { id: true, name: true, category: true } },
      batch: { select: { id: true, code: true, producedAt: true } },
      soldToClient: { select: { id: true, name: true } },
    },
  });

  if (!cartridge) return NextResponse.json({ found: false }, { status: 200 });

  return NextResponse.json({
    found: true,
    cartridge: {
      id: cartridge.id,
      arucoIdL: cartridge.arucoIdL,
      arucoIdR: cartridge.arucoIdR,
      plantType: cartridge.plantType,
      batch: cartridge.batch,
      status: cartridge.status,
      expiresAt: cartridge.expiresAt,
      soldToClient: cartridge.soldToClient,
      soldAt: cartridge.soldAt,
      firstSeenAt: cartridge.firstSeenAt,
      firstSeenDeviceId: cartridge.firstSeenDeviceId,
      firstSeenSlot: cartridge.firstSeenSlot,
      completedAt: cartridge.completedAt,
    },
  });
}
