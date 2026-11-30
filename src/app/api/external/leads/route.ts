// Leads external API — bearer CRM_API_TOKEN.
//   POST /api/external/leads  → create (or merge) a lead
//   GET  /api/external/leads  → list the live leads
//
// Fed by the website order/demo forms (Astro /api/order), which post a
// lead-shaped body. **The body it accepts has not changed**: the same keys,
// the same optionality, the same 200 with `{ ok, id, merged }`. What changed
// is where the row lands.
//
// Leads and contacts were merged into one person row in November 2026
// (`Contact`, with `kind` = lead | supplier), because they were always the
// same thing: a new relationship that has not become a client yet. So this
// route writes a `Contact` with kind = "lead" and NOT a `Lead` — the `Lead`
// table is the closed record of a cold campaign that ended, and a hotel
// writing in today must land where somebody is looking.
//
// The mapping is src/lib/lead-merge.ts, the same module the one-off merge
// script used, so the website's people and the fifteen that moved across are
// shaped identically.
//
// Merging: a repeat form submission from an address already in People fills
// the blanks on that person and appends to their note. It never overwrites —
// what is on the row was put there by somebody who met them.

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';
import { contactFromLead, fillBlanksFromLead, type LeadLike } from '@/lib/lead-merge';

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
// The segment is not stored any more — `Contact` has a role, which is what a
// person does — but it still decides the role and, where it has none, a line
// of the note. See SEGMENT_ROLE in src/lib/lead-merge.ts.
function toSegment(raw?: string, ...hints: (string | undefined)[]): string {
  const v = (raw ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if ((SEGMENTS as readonly string[]).includes(v)) return v;
  const hay = hints.filter(Boolean).join(' ').toLowerCase();
  if (hay.includes('hotel')) return 'HOTEL';
  if (hay.includes('partner')) return 'OTHER';
  return 'OTHER';
}

export async function POST(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = leadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid data' },
      { status: 400 },
    );
  }
  const d = parsed.data;
  const email = d.email && d.email.length ? d.email.toLowerCase() : null;

  const leadLike: LeadLike = {
    name: d.name,
    email,
    phone: d.phone ?? null,
    venue: d.venue ?? null,
    segment: toSegment(d.segment, d.product, d.source),
    city: d.city ?? null,
    country: d.country ?? null,
    language: d.language || 'en',
    source: d.source ?? null,
    product: d.product ?? null,
    notes: d.notes ?? null,
  };

  // Somebody already here with that address is the same person. Suppliers
  // count: the man who sells us substrate asking about a module is not a
  // second row, and the fill-the-blanks rule cannot do him any harm.
  if (email) {
    const existing = await prisma.contact.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        company: true,
        email: true,
        phone: true,
        role: true,
        city: true,
        country: true,
        source: true,
        note: true,
        contactedAt: true,
        convertedToClientId: true,
      },
    });
    if (existing) {
      const { data } = fillBlanksFromLead(existing, leadLike);
      if (Object.keys(data).length) {
        await prisma.contact.update({ where: { id: existing.id }, data });
      }
      return NextResponse.json({ ok: true, id: existing.id, merged: true });
    }
  }

  // "card" is the stored source for somebody who filled in a form on the site
  // (src/lib/office.ts prints it as "Form"), and it is the fallback when the
  // site sent no source of its own.
  const fresh = contactFromLead(leadLike);
  const contact = await prisma.contact.create({
    data: { ...fresh, source: fresh.source ?? 'card' },
    select: { id: true },
  });
  return NextResponse.json({ ok: true, id: contact.id, merged: false });
}

export async function GET(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;
  const url = new URL(req.url);
  const contactedParam = url.searchParams.get('contacted');

  // The live leads: people, with the keys a lead used to have where they still
  // mean something (`venue` is the company, `language` is the language) plus
  // the two facts that replaced the pipeline — when somebody got back to them
  // and whether they became a client. `status` and `segment` are gone, because
  // a five-stage pipeline nobody kept up to date is not information.
  const contacts = await prisma.contact.findMany({
    where: {
      kind: 'lead',
      ...(contactedParam === 'no'
        ? { contactedAt: null }
        : contactedParam === 'yes'
          ? { contactedAt: { not: null } }
          : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
    select: {
      id: true,
      name: true,
      company: true,
      email: true,
      phone: true,
      role: true,
      city: true,
      country: true,
      lang: true,
      source: true,
      note: true,
      contactedAt: true,
      convertedToClientId: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    leads: contacts.map((c) => ({
      id: c.id,
      name: c.name,
      venue: c.company,
      company: c.company,
      email: c.email,
      phone: c.phone,
      role: c.role,
      city: c.city,
      country: c.country,
      language: c.lang,
      source: c.source,
      notes: c.note,
      contactedAt: c.contactedAt,
      clientId: c.convertedToClientId,
      createdAt: c.createdAt,
    })),
  });
}
