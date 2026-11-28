// POST /api/external/cartridges/lookup-by-code
// Body: { code: string }
// Look up a cartridge by its Code128 sticker text (e.g. "RG-042").
// Same response shape as ../lookup/route.ts. Read-only.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';

export const runtime = 'nodejs';

const CODE_RE = /^[A-Z]{2}-\d{3}$/;

export async function POST(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  let body: { code?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const code = String(body.code || '').trim().toUpperCase();
  if (!CODE_RE.test(code)) {
    return NextResponse.json({ error: 'code must match ^[A-Z]{2}-\\d{3}$ (e.g. RG-042)' }, { status: 400 });
  }

  const cartridge = await prisma.cartridge.findUnique({
    where: { code },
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
      code: cartridge.code,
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
