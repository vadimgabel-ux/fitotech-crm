// POST /api/external/cartridges/produce
// Body: { plantTypeId: string, count: number, notes?: string }
// Creates a new CartridgeBatch + N Cartridges with sequential ArUco IDs.
// Returns batch info + the list of cartridges + a link to the printable PDF.
//
// Auth: bearer CRM_API_TOKEN (used by ourselves and by FitoTech if needed).
// Also callable from CRM admin UI (where the user identity is taken from
// session — this route handles the bearer case for service-to-service use;
// admin UI uses a thin wrapper server action that injects the user's id.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireExternalToken, nextBatchCode, allocateArucoPairs, allocateCartridgeCodes, EXPIRY_DAYS } from '@/lib/external-auth';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  let body: { plantTypeId?: string; count?: number; notes?: string; createdById?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const { plantTypeId, count, notes, createdById } = body;
  if (!plantTypeId) return NextResponse.json({ error: 'plantTypeId required' }, { status: 400 });
  if (!count || count < 1 || count > 256) return NextResponse.json({ error: 'count must be 1..256' }, { status: 400 });

  const plantType = await prisma.plantType.findUnique({ where: { id: plantTypeId } });
  if (!plantType) return NextResponse.json({ error: 'plantType not found' }, { status: 404 });

  // createdBy fallback — service token can pass any User id; if missing, use first admin
  let userId = createdById;
  if (!userId) {
    const admin = await prisma.user.findFirst({ where: { role: 'ADMIN', active: true }, orderBy: { createdAt: 'asc' } });
    if (!admin) return NextResponse.json({ error: 'No admin user to attribute the batch to' }, { status: 500 });
    userId = admin.id;
  }

  const pairs = await allocateArucoPairs(prisma, count);
  // 2026-09-02: откат к ArUco — Code128/QR не читаются в реальной сцене M60.
  // Новые картриджи создаются без `code`, PDF-роут делает ArUco layout.
  const code = await nextBatchCode(prisma);
  const expiresAt = new Date(Date.now() + EXPIRY_DAYS * 24 * 3600 * 1000);

  const result = await prisma.$transaction(async (tx) => {
    const batch = await tx.cartridgeBatch.create({
      data: { code, plantTypeId, totalCount: count, notes: notes || null, createdById: userId! },
    });
    const data = pairs.map((p) => ({
      arucoIdL: p.arucoIdL,
      arucoIdR: p.arucoIdR,
      batchId: batch.id,
      plantTypeId,
      status: 'STOCK' as const,
      expiresAt,
    }));
    await tx.cartridge.createMany({ data });
    const cartridges = await tx.cartridge.findMany({
      where: { batchId: batch.id },
      orderBy: [{ arucoIdL: 'asc' }, { arucoIdR: 'asc' }],
      select: { id: true, arucoIdL: true, arucoIdR: true, expiresAt: true },
    });
    return { batch, cartridges };
  });

  return NextResponse.json({
    batch: result.batch,
    cartridges: result.cartridges,
    pdfUrl: `/admin/cartridges/batch/${result.batch.id}/stickers.pdf`,
  });
}
