// POST /api/external/outreach/run-due — bearer CRM_API_TOKEN.
// Sends every PLANNED touch that is DUE (scheduledFor <= now) for a lead that:
//   - has autopilot = true,  - has an email,  - is not WON/LOST.
// Marks each SENT and bumps the lead NEW -> CONTACTED. Designed to be hit by a cron
// every ~10 min. Nothing is sent for leads without autopilot, so it is safe by default.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';
import { sendMail } from '@/lib/email';

export const runtime = 'nodejs';

const MAX_PER_RUN = 50;

export async function POST(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  const now = new Date();
  const due = await prisma.leadTouch.findMany({
    where: {
      status: 'PLANNED',
      channel: 'email', // cron only auto-sends email; LinkedIn touches are sent manually
      kind: { in: ['COLD_1', 'FOLLOWUP_2', 'FOLLOWUP_3'] }, // never auto-send Ambassador / one-off emails
      scheduledFor: { lte: now },
      lead: { autopilot: true, email: { not: null }, status: { notIn: ['WON', 'LOST'] } },
    },
    include: { lead: true },
    orderBy: { scheduledFor: 'asc' },
    take: MAX_PER_RUN,
  });

  let sent = 0, failed = 0;
  const log: Array<Record<string, string>> = [];

  for (const t of due) {
    const email = t.lead.email!;
    try {
      await sendMail({ to: email, subject: t.subject, text: t.body });
      await prisma.$transaction([
        prisma.leadTouch.update({ where: { id: t.id }, data: { status: 'SENT', sentAt: new Date() } }),
        ...(t.lead.status === 'NEW'
          ? [prisma.lead.update({ where: { id: t.leadId }, data: { status: 'CONTACTED' } })]
          : []),
      ]);
      sent++;
      log.push({ venue: t.lead.venue ?? t.lead.name, kind: t.kind, to: email });
    } catch (e) {
      failed++;
      log.push({ venue: t.lead.venue ?? t.lead.name, kind: t.kind, error: (e as Error).message });
    }
  }

  return NextResponse.json({ ok: true, at: now.toISOString(), due: due.length, sent, failed, log });
}
