// GET /admin/cartridges/batch/[id]/stickers.png?cart=N
// Same data as the PDF route, but rasterized via Ghostscript before returning.
// This is the path the macOS Automator helper hits — Big Sur's cgpdftoraster
// filter crashes on @react-pdf-generated PDFs, so we hand the printer a PNG
// it can simply scale + send via the (stable) image filter chain.
//
// cart=N (default 0) picks which cartridge from the batch to render. The
// PrintLabel.app helper prints one PNG per invocation, so multi-cartridge
// batches are handled by the client opening N fitotech-print:// URLs in
// sequence, each with a different cart index. Prior versions always rendered
// cartridges[0] which silently dropped 2nd..N-th stickers — and operators
// were duplicating sticker #0 onto multiple physical cartridges to compensate,
// breaking ArUco uniqueness.
//
// Auth: same dual path as stickers.pdf — session cookie OR signed sig=&exp=
// for headless helper apps. cart= is not part of the signature (any value
// 0..count-1 is fine within an already-authorized batch).

import { renderToBuffer } from '@react-pdf/renderer';
import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { verifyPrintSig } from '@/lib/print-sign';
import { notFound } from 'next/navigation';
import { StickerTape, type StickerInput } from '../stickers.pdf/pdf-doc';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Bake the sticker(s) PDF in-memory, then rasterize via Ghostscript → PNG.
// Renders at 340 DPI (≈800×320px on a 60×24mm strip — sharp for Brother
// PT-P700's 180dpi head + headroom). Switched from pdftoppm to gs because
// Alpine's poppler doesn't ship Helvetica substitution fonts, producing
// text-less output; gs bundles its own fonts and always renders glyphs.
async function pdfToPng(pdfBuf: Buffer): Promise<Buffer> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'sticker-png-'));
  const pdfPath = path.join(dir, 'in.pdf');
  const outPath = path.join(dir, 'out.png');
  try {
    await fs.writeFile(pdfPath, pdfBuf);
    await new Promise<void>((resolve, reject) => {
      const child = spawn('gs', [
        '-dNOPAUSE', '-dBATCH', '-dSAFER', '-q',
        '-sDEVICE=png16m',
        '-r340',
        '-dFirstPage=1', '-dLastPage=1',
        `-sOutputFile=${outPath}`,
        pdfPath,
      ]);
      let stderr = '';
      child.stderr.on('data', (d: Buffer) => { stderr += d.toString(); });
      child.on('error', reject);
      child.on('close', (code) => {
        if (code !== 0) reject(new Error(`gs exited ${code}: ${stderr}`));
        else resolve();
      });
    });
    const png = await fs.readFile(outPath);
    return png;
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const sig = url.searchParams.get('sig');
  const exp = url.searchParams.get('exp');
  let sessionUserId: string | null = null;
  if (!verifyPrintSig(id, sig, exp)) {
    const u = await requireUser();
    sessionUserId = u.id;
  }

  // Bump the batch's print counter — but ONLY on cart=0 (the client walks
  // cart=0..N-1 in one physical print run, so bumping every call would count
  // one run as N prints on a batch of N cartridges). First hit stamps
  // firstPrintedAt (COALESCE keeps original stamp on reprints). Non-fatal:
  // print continues even if the tracking write fails.
  // (Re-parsed as cartIdx below for actual PNG rendering; this is a cheap
  // pre-check so we don't hit the DB on every N-1 non-zero cart requests.)
  const _cartParamForBump = url.searchParams.get('cart');
  if (_cartParamForBump == null || _cartParamForBump === '0') {
    try {
      await prisma.$executeRaw`
        UPDATE "CartridgeBatch"
        SET "printCount"      = "printCount" + 1,
            "lastPrintedAt"   = NOW(),
            "lastPrintedById" = ${sessionUserId},
            "firstPrintedAt"  = COALESCE("firstPrintedAt", NOW())
        WHERE id = ${id}
      `;
    } catch { /* swallow — print continues */ }
  }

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
      // Новый формат — Code128, ArUco PNG не нужны.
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
      // Legacy ArUco: нужны оба PNG-файла.
      const fileL = path.join(publicDir, `${c.arucoIdL}.png`);
      const fileR = path.join(publicDir, `${c.arucoIdR}.png`);
      try {
        require('fs').accessSync(fileL);
        require('fs').accessSync(fileR);
      } catch { return null; }
      return {
        arucoIdL: c.arucoIdL,
        arucoIdR: c.arucoIdR,
        fileL, fileR,
        plantName: batch.plantType.name,
        expiresAt: c.expiresAt,
        batchCode: batch.code,
        code: null,
      };
    })
    .filter((x): x is StickerInput => x !== null);

  if (cartridges.length === 0) {
    return new Response('No cartridges with marker images', { status: 404 });
  }

  const cartParam = url.searchParams.get('cart');
  const cartIdx = cartParam == null ? 0 : Number.parseInt(cartParam, 10);
  if (!Number.isInteger(cartIdx) || cartIdx < 0 || cartIdx >= cartridges.length) {
    return new Response(`cart=${cartParam} out of range [0..${cartridges.length - 1}]`, { status: 400 });
  }

  const pdfBuf = await renderToBuffer(StickerTape({ cartridges: [cartridges[cartIdx]] }));
  const pngBuf = await pdfToPng(Buffer.from(pdfBuf as unknown as ArrayBuffer));

  return new Response(pngBuf as unknown as BodyInit, {
    headers: {
      'Content-Type': 'image/png',
      'Content-Disposition': `inline; filename="${batch.code}-sticker-${cartIdx + 1}of${cartridges.length}.png"`,
    },
  });
}
