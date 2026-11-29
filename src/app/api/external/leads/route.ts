// Leads external API — bearer CRM_API_TOKEN.
//   POST /api/external/leads  → create (or merge) a sales lead
//   GET  /api/external/leads  → list live leads (optional ?status= & ?segment=)
//
// Fed by the website order/demo forms (Astro /api/order).
// A lead with the same email that is still open (not WON/LOST) is merged
// rather than duplicated, so repeat form submissions don't pile up.
//
// Archived leads are invisible to both verbs. A name that was archived and
// then writes in from the site is somebody getting in touch now: it must land
// in the list as a new lead, not vanish into a row nobody is looking at.

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';
import type { LeadSegment, LeadStatus } from '@prisma/client';

export const runtime = 'nodejs';

const SEGMENTS = ['HOTEL', 'FINE_DINING', 'WELLNESS', 'INSTITUTIONAL', 'RETAIL', 'OTHER'] as const;

const leadSchema = z.object({
  name: z.string().trim().min(1, 'name is required'),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  segment: z.string().trim().optional(),
  city: z.string().trim().optional(),
  country: z.string().trim().optional(),
  language: z.string().trim().optional(),
  source: z.string().trim().optional(),
  product: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

// Normalise a free-form segment string (or guess from product/source text).
function toSegment(raw?: string, ...hints: (string | undefined)[]): LeadSegment {
  const v = (raw ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if ((SEGMENTS as readonly string[]).includes(v)) return v as LeadSegment;
  const hay = hints.filter(Boolean).join(' ').toLowerCase();
  if (hay.includes('hotel')) return 'HOTEL';
  if (hay.includes('partner')) return 'OTHER';
  return 'OTHER';
}

export async function POST(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  let json: unknown;
  try { json = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const parsed = leadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid data' }, { status: 400 });
  }
  const d = parsed.data;
  const email = d.email && d.email.length ? d.email : null;
  const lang = (d.language || 'en').slice(0, 2).toLowerCase();
  const segment = toSegment(d.segment, d.product, d.source);

  // Merge into an existing OPEN lead with the same email, if any.
  if (email) {
    const existing = await prisma.lead.findFirst({
      where: { email, status: { notIn: ['WON', 'LOST'] }, archivedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (existing) {
      const stamp = new Date().toISOString().slice(0, 10);
      const mergeNote = [d.source, d.product].filter(Boolean).join(' · ');
      const lead = await prisma.lead.update({
        where: { id: existing.id },
        data: {
          name: d.name || existing.name,
          phone: d.phone || existing.phone,
          venue: d.venue || existing.venue,
          city: d.city || existing.city,
          country: d.country || existing.country,
          language: lang || existing.language,
          notes: [existing.notes, mergeNote && `[${stamp}] ${mergeNote}`, d.notes]
            .filter(Boolean).join('\n') || null,
        },
      });
      return NextResponse.json({ ok: true, id: lead.id, merged: true });
    }
  }

  const lead = await prisma.lead.create({
    data: {
      name: d.name,
      email,
      phone: d.phone || null,
      venue: d.venue || null,
      segment,
      city: d.city || null,
      country: d.country || null,
      language: lang,
      source: d.source || null,
      product: d.product || null,
      notes: d.notes || null,
    },
  });
  return NextResponse.json({ ok: true, id: lead.id, merged: false });
}

export async function GET(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;
  const url = new URL(req.url);
  const status = url.searchParams.get('status')?.toUpperCase();
  const segment = url.searchParams.get('segment')?.toUpperCase();
  const leads = await prisma.lead.findMany({
    where: {
      archivedAt: null,
      ...(status ? { status: status as LeadStatus } : {}),
      ...(segment ? { segment: segment as LeadSegment } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
  return NextResponse.json({ leads });
}
