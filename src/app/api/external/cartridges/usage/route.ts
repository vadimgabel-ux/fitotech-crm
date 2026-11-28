// POST /api/external/cartridges/usage
// Body: { arucoId, fitotechDeviceId, slotIndex, clientCrmId?, event }
// event = 'first_seen' | 'cycle_completed'
//
// State machine:
//   STOCK / SOLD  --first_seen-->  IN_USE   (set firstSeen* fields)
//   IN_USE        --cycle_completed-->  COMPLETED   (set completedAt)
//
// Idempotent — if the cartridge is already past the requested state we just
// return its current row without mutating.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  let body: {
    arucoIdL?: number;
    arucoIdR?: number;
    fitotechDeviceId?: number;
    fitotechDeviceName?: string;
    slotIndex?: number;
    clientCrmId?: string;
    event?: 'first_seen' | 'cycle_completed';
  };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const L = Number(body.arucoIdL);
  const R = Number(body.arucoIdR);
  const fitotechDeviceId = Number(body.fitotechDeviceId);
  const slotIndex = Number(body.slotIndex);
  if (!Number.isInteger(L) || L < 0 || L > 999) return NextResponse.json({ error: 'arucoIdL 0..999' }, { status: 400 });
  if (!Number.isInteger(R) || R < 0 || R > 999) return NextResponse.json({ error: 'arucoIdR 0..999' }, { status: 400 });
  if (!Number.isInteger(fitotechDeviceId)) return NextResponse.json({ error: 'fitotechDeviceId required' }, { status: 400 });
  if (!Number.isInteger(slotIndex) || slotIndex < 0) return NextResponse.json({ error: 'slotIndex required' }, { status: 400 });
  if (body.event !== 'first_seen' && body.event !== 'cycle_completed') {
    return NextResponse.json({ error: 'event must be first_seen | cycle_completed' }, { status: 400 });
  }

  const cartridge = await prisma.cartridge.findUnique({ where: { arucoIdL_arucoIdR: { arucoIdL: L, arucoIdR: R } } });
  if (!cartridge) return NextResponse.json({ error: 'Cartridge pair not found' }, { status: 404 });

  // Block usage of expired cartridges (60 days from production)
  if (cartridge.status === 'EXPIRED' || (cartridge.expiresAt && cartridge.expiresAt < new Date())) {
    return NextResponse.json({ ok: false, error: 'Cartridge is EXPIRED', cartridge });
  }

  if (cartridge.status === 'RECALLED') {
    return NextResponse.json({ ok: false, error: 'Cartridge is RECALLED', cartridge });
  }

  let updated = cartridge;
  if (body.event === 'first_seen') {
    if (cartridge.status === 'STOCK' || cartridge.status === 'SOLD') {
      const deviceName = typeof body.fitotechDeviceName === 'string'
        ? body.fitotechDeviceName.trim().slice(0, 60) || null
        : null;
      updated = await prisma.cartridge.update({
        where: { id: cartridge.id },
        data: {
          status: 'IN_USE',
          firstSeenAt: new Date(),
          firstSeenDeviceId: fitotechDeviceId,
          firstSeenDeviceName: deviceName,
          firstSeenSlot: slotIndex,
          // If client wasn't pre-assigned via invoice, capture it now from FitoTech
          soldToClientId: cartridge.soldToClientId ?? body.clientCrmId ?? null,
          soldAt: cartridge.soldAt ?? (body.clientCrmId ? new Date() : null),
        },
      });
    }
  } else if (body.event === 'cycle_completed') {
    if (cartridge.status === 'IN_USE') {
      updated = await prisma.cartridge.update({
        where: { id: cartridge.id },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
    }
  }

  return NextResponse.json({ ok: true, newStatus: updated.status, cartridge: updated });
}
