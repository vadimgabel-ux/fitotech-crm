import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';

// Serves the permanently-stored closing photo bytes for a completed cartridge.
// fitotech.lu deletes its photos after 30 days; we keep our own copy in Postgres
// (Cartridge.closingPhotoData, bytea) and serve it from here. Admin-only.
//
// Bytes are immutable for the lifetime of the row (a re-save overwrites them
// atomically), so long cache headers are safe.
export const dynamic = 'force-dynamic';

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ cartridgeId: string }> },
) {
  await requireAdmin();
  const { cartridgeId } = await ctx.params;

  const row = await prisma.cartridge.findUnique({
    where: { id: cartridgeId },
    select: { closingPhotoData: true },
  });

  if (!row || !row.closingPhotoData) {
    return new NextResponse('Not found', { status: 404 });
  }

  // We don't store the mimetype — fitotech photos are jpeg. If we ever accept
  // png/webp uploads, persist the mime alongside the bytes.
  const body = new Uint8Array(row.closingPhotoData);
  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'image/jpeg',
      'Content-Length': String(body.byteLength),
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
