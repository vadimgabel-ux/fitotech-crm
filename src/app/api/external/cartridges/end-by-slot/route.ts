// POST /api/external/cartridges/end-by-slot
// Body: { fitotechDeviceId, slotIndex }
// Finds the IN_USE cartridge attached to this (device, slot) and marks it
// COMPLETED. Called from FitoTech "End cycle" button on the slot card.
// Idempotent — silently no-ops if no IN_USE cartridge there.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  let body: { fitotechDeviceId?: number; slotIndex?: number };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const fitotechDeviceId = Number(body.fitotechDeviceId);
  const slotIndex = Number(body.slotIndex);
  if (!Number.isInteger(fitotechDeviceId) || !Number.isInteger(slotIndex)) {
    return NextResponse.json({ error: 'fitotechDeviceId and slotIndex required' }, { status: 400 });
  }

  const cartridge = await prisma.cartridge.findFirst({
    where: {
      status: 'IN_USE',
      firstSeenDeviceId: fitotechDeviceId,
      firstSeenSlot: slotIndex,
    },
  });
  if (!cartridge) return NextResponse.json({ completed: false, reason: 'no IN_USE cartridge here' });

  await prisma.cartridge.update({
    where: { id: cartridge.id },
    data: { status: 'COMPLETED', completedAt: new Date() },
  });

  return NextResponse.json({
    completed: true,
    cartridgeId: cartridge.id,
    pair: { L: cartridge.arucoIdL, R: cartridge.arucoIdR },
  });
}
