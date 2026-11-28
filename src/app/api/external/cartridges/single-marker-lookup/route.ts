// POST /api/external/cartridges/single-marker-lookup
// Body: { arucoId, fitotechDeviceId, slotIndex }
// Fallback used by FitoTech when CV finds only ONE marker in a slot (one of
// the pair was missed due to a glare/angle/lighting in a single frame).
// Returns the IN_USE cartridge that has this marker as L or R AND was
// already registered on this exact (deviceId, slotIndex) — that's strong
// evidence the cartridge is still there, just one of its 2 ArUcos didn't
// read this time.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  let body: { arucoId?: number; fitotechDeviceId?: number; slotIndex?: number };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const arucoId = Number(body.arucoId);
  const fitotechDeviceId = Number(body.fitotechDeviceId);
  const slotIndex = Number(body.slotIndex);
  if (!Number.isInteger(arucoId) || arucoId < 0 || arucoId > 999) {
    return NextResponse.json({ error: 'arucoId 0..999' }, { status: 400 });
  }
  if (!Number.isInteger(fitotechDeviceId)) return NextResponse.json({ error: 'fitotechDeviceId required' }, { status: 400 });
  if (!Number.isInteger(slotIndex)) return NextResponse.json({ error: 'slotIndex required' }, { status: 400 });

  const cartridge = await prisma.cartridge.findFirst({
    where: {
      status: 'IN_USE',
      firstSeenDeviceId: fitotechDeviceId,
      firstSeenSlot: slotIndex,
      OR: [{ arucoIdL: arucoId }, { arucoIdR: arucoId }],
    },
    include: {
      plantType: { select: { id: true, name: true } },
      batch: { select: { id: true, code: true } },
    },
  });

  if (!cartridge) return NextResponse.json({ found: false });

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
    },
  });
}
