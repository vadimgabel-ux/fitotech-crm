// ─────────────────────────────────────────────────────────────────────
// POST /api/card-scan — one photographed business card in, suggested fields
// out. Nothing is written to the database here: the answer goes to the form on
// /scan, a human corrects it, and the save is a separate, deliberate act.
//
// The photo arrives as raw bytes rather than JSON with base64 in it: a server
// action's body limit is 10 MB and base64 is a third bigger than the file,
// which would reject photos a phone takes every day. The bytes are written to
// UPLOAD_DIR immediately so the same image does not have to travel twice, and
// the stored name travels with the fields.
//
// Three outcomes, all of them HTTP 200 so the form can open either way:
//   { available: true,  fields: {...} }        — read, check it by eye
//   { available: false, fields: null }         — no API key on this server
//   { available: true,  fields: null, error }  — refusal, bad answer, API down
// A request that is not a photograph at all is a 400 and says what is wrong.
// ─────────────────────────────────────────────────────────────────────

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import {
  CARD_SCAN_MIMES,
  MAX_CARD_BYTES,
  cardScanAvailable,
  parseCard,
  type CardScanMime,
  type CardFields,
} from '@/lib/card-scan';
import { findByEmail } from '@/lib/card-contacts';
import { cardPhotoName, sweepAbandonedCardPhotos, writeCardPhoto } from '@/lib/card-photo';

export const dynamic = 'force-dynamic';

// A name a phone or a laptop handed us, kept for the attachment row and never
// used as a path: the file on disk is named by us (src/lib/uploads.ts).
function originalFilename(req: Request): string | null {
  const raw = req.headers.get('x-card-filename');
  if (!raw) return null;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // Keep the raw header if it was not percent-encoded.
  }
  const clean = decoded.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 200);
  return clean || null;
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Sign in again to scan a card.' }, { status: 401 });
  }

  const mime = (req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!CARD_SCAN_MIMES.includes(mime as CardScanMime)) {
    return NextResponse.json(
      { error: 'That is not a photo. Take a JPEG, PNG or WebP picture of the card.' },
      { status: 400 },
    );
  }

  const bytes = new Uint8Array(await req.arrayBuffer());
  if (!bytes.byteLength) {
    return NextResponse.json({ error: 'The photo came through empty. Take it again.' }, { status: 400 });
  }
  if (bytes.byteLength > MAX_CARD_BYTES) {
    return NextResponse.json(
      { error: 'That photo is over 8 MB. Take it again at a smaller size.' },
      { status: 413 },
    );
  }

  const available = cardScanAvailable();
  let fields: CardFields | null = null;
  let error: string | null = null;

  if (available) {
    try {
      const read = await parseCard(Buffer.from(bytes).toString('base64'), mime as CardScanMime);
      const { usage: _usage, ...rest } = read;
      fields = rest;
    } catch (e) {
      // The photo is still worth keeping: he can read the card off it and type
      // the fields in. So this is not a failed request, it is a read that did
      // not work, said plainly.
      error = e instanceof Error ? e.message : 'The card could not be read. Type it in by hand.';
      console.error('[card-scan]', error);
    }
  }

  // Keep the photo whatever happened above.
  const photo = await writeCardPhoto(cardPhotoName(mime), bytes);

  if (photo) {
    void sweepAbandonedCardPhotos(async (names) => {
      const [contacts, attachments] = await Promise.all([
        prisma.contact.findMany({ where: { photo: { in: names } }, select: { photo: true } }),
        prisma.taskAttachment.findMany({
          where: { stored: { in: names } },
          select: { stored: true },
        }),
      ]);
      return new Set(
        [...contacts.map((c) => c.photo), ...attachments.map((a) => a.stored)].filter(
          (n): n is string => Boolean(n),
        ),
      );
    }).catch((e) => console.error('[card-scan] sweep:', e instanceof Error ? e.message : e));
  }

  const duplicate = fields?.email ? await findByEmail(fields.email) : null;

  return NextResponse.json({
    available,
    fields,
    error,
    duplicate,
    photo,
    mime,
    size: bytes.byteLength,
    filename: originalFilename(req),
  });
}
