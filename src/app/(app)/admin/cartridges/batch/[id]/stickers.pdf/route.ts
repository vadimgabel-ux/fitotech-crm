// GET /admin/cartridges/batch/[id]/stickers.pdf
// Streams a PDF where every page = one 50×24mm sticker (composite pair).

import { renderToStream } from '@react-pdf/renderer';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { verifyPrintSig } from '@/lib/print-sign';
import { notFound } from 'next/navigation';
import path from 'node:path';
import fs from 'node:fs';
import { StickerTape, type StickerInput } from './pdf-doc';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  // Two auth paths:
  //   1) Logged-in CRM session (cookie) — normal browser-print flow.
  //   2) Signed URL ?sig=&exp= — the "Print direct" Automator helper has no
  //      session cookie, so the CRM-rendered button bakes in an HMAC-signed
  //      URL valid for 1 hour. Verified against PRINT_SIGNING_SECRET.
  const url = new URL(req.url);
  const sig = url.searchParams.get('sig');
  const exp = url.searchParams.get('exp');
  let sessionUserId: string | null = null;
  if (!verifyPrintSig(id, sig, exp)) {
    const u = await requireUser();
    sessionUserId = u.id;
  }

  // Bump print counter. First fetch also stamps firstPrintedAt (COALESCE keeps
  // the original stamp on re-prints). lastPrintedById is null for signed-URL
  // fetches (the Automator helper has no session). Non-fatal — we don't want
  // a tracking-DB hiccup to kill an in-progress print.
  try {
    await prisma.$executeRaw`
      UPDATE "CartridgeBatch"
      SET "printCount"      = "printCount" + 1,
          "lastPrintedAt"   = NOW(),
          "lastPrintedById" = ${sessionUserId},
          "firstPrintedAt"  = COALESCE("firstPrintedAt", NOW())
      WHERE id = ${id}
    `;
  } catch { /* swallow — printing continues */ }

  const batch = await prisma.cartridgeBatch.findUnique({
    where: { id },
    include: {
      plantType: true,
      cartridges: {
        orderBy: [{ arucoIdL: 'asc' }, { arucoIdR: 'asc' }],
        select: { arucoIdL: true, arucoIdR: true, code: true, expiresAt: true },
      },
    },
  });
  if (!batch) notFound();

  const publicDir = path.join(process.cwd(), 'public', 'aruco');
  const cartridges = batch.cartridges
    .map((c): StickerInput | null => {
      // Code128-стикер: ArUco картинки не нужны.
      if (c.code) {
        return {
          arucoIdL: c.arucoIdL,
          arucoIdR: c.arucoIdR,
          fileL: '', fileR: '',
          plantName: batch.plantType.name,
          expiresAt: c.expiresAt,
          batchCode: batch.code,
          code: c.code,
        };
      }
      // Legacy ArUco: два PNG-файла обязательны.
      const fileL = path.join(publicDir, `${c.arucoIdL}.png`);
      const fileR = path.join(publicDir, `${c.arucoIdR}.png`);
      if (!fs.existsSync(fileL) || !fs.existsSync(fileR)) return null;
      return {
        arucoIdL: c.arucoIdL,
        arucoIdR: c.arucoIdR,
        fileL,
        fileR,
        plantName: batch.plantType.name,
        expiresAt: c.expiresAt,
        batchCode: batch.code,
        code: null,
      };
    })
    .filter((x): x is StickerInput => x !== null);

  const stream = await renderToStream(StickerTape({ cartridges }));
  return new Response(stream as unknown as ReadableStream, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${batch.code}-pair-stickers.pdf"`,
    },
  });
}
