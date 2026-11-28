// POST /api/external/outreach/import — bearer CRM_API_TOKEN.
// Seeds outreach leads + their planned touches (idempotent). Body:
// { leads: [ { name?, email?, venue, segment?, city?, country?, language?, source?,
//              touches: [ { kind, subject, body, scheduledFor? } ] } ] }
// A lead is matched by email (or venue+source if no email). If it already has touches,
// touch creation is skipped — so re-running the import is safe.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';
import type { LeadSegment, TouchKind } from '@prisma/client';

export const runtime = 'nodejs';

const SEGMENTS = ['HOTEL', 'FINE_DINING', 'WELLNESS', 'INSTITUTIONAL', 'RETAIL', 'OTHER'];
const KINDS = ['COLD_1', 'FOLLOWUP_2', 'FOLLOWUP_3', 'LI_CONNECT', 'LI_DM_1', 'LI_DM_2', 'IG_DM_1', 'IG_DM_2', 'WA_MSG_1', 'WA_MSG_2', 'AMBASSADOR', 'OTHER'];

function seg(v?: string): LeadSegment {
  const s = (v ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  return (SEGMENTS.includes(s) ? s : 'OTHER') as LeadSegment;
}
function kind(v?: string): TouchKind {
  const k = (v ?? '').trim().toUpperCase();
  return (KINDS.includes(k) ? k : 'OTHER') as TouchKind;
}

export async function POST(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  let json: any;
  try { json = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const leads = Array.isArray(json?.leads) ? json.leads : null;
  if (!leads) return NextResponse.json({ error: 'leads array required' }, { status: 400 });

  let created = 0, matched = 0, touchesCreated = 0;

  for (const l of leads) {
    const email = typeof l.email === 'string' && l.email.trim() ? l.email.trim() : null;
    const venue = typeof l.venue === 'string' ? l.venue.trim() : '';
    const name = (typeof l.name === 'string' && l.name.trim()) ? l.name.trim() : (venue || 'Unknown');

    let lead = email
      ? await prisma.lead.findFirst({ where: { email } })
      : await prisma.lead.findFirst({ where: { venue: venue || undefined, source: l.source || undefined } });

    if (!lead) {
      lead = await prisma.lead.create({
        data: {
          name,
          email,
          venue: venue || null,
          segment: seg(l.segment),
          city: l.city || null,
          country: l.country || null,
          language: (l.language || 'en').slice(0, 2).toLowerCase(),
          source: l.source || 'Outreach',
          linkedinUrl: l.linkedinUrl || null,
        },
      });
      created++;
    } else {
      matched++;
    }
    const patch: Record<string, unknown> = {};
    if (l.linkedinUrl && lead.linkedinUrl !== l.linkedinUrl) patch.linkedinUrl = l.linkedinUrl;
    if (typeof l.instagramHandle === 'string' && l.instagramHandle.trim() && lead.instagramHandle !== l.instagramHandle.trim()) {
      patch.instagramHandle = l.instagramHandle.trim();
    }
    if (typeof l.phone === 'string' && l.phone.trim() && !lead.phone) patch.phone = l.phone.trim();
    if (l.isAmbassador === true && !lead.isAmbassador) patch.isAmbassador = true;
    if (Object.keys(patch).length) {
      lead = await prisma.lead.update({ where: { id: lead.id }, data: patch });
    }

    if (Array.isArray(l.touches)) {
      for (const t of l.touches) {
        if (!t?.subject || !t?.body) continue;
        const k = kind(t.kind);
        // idempotent per (lead, kind) — re-running adds only missing touches
        const exists = await prisma.leadTouch.findFirst({ where: { leadId: lead.id, kind: k } });
        if (exists) continue;
        await prisma.leadTouch.create({
          data: {
            leadId: lead.id,
            kind: k,
            channel: typeof t.channel === 'string' ? t.channel : 'email',
            subject: String(t.subject),
            body: String(t.body),
            scheduledFor: t.scheduledFor ? new Date(t.scheduledFor) : null,
          },
        });
        touchesCreated++;
      }
    }
  }

  return NextResponse.json({ ok: true, leadsCreated: created, leadsMatched: matched, touchesCreated });
}
