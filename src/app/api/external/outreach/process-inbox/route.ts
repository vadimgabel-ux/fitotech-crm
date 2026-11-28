// POST /api/external/outreach/process-inbox — bearer CRM_API_TOKEN.
// Polls i@fitotech.lu over IMAP and reacts to replies/bounces from campaign leads:
//   - hard bounce  → lead LOST + autopilot off + remaining PLANNED email touches SKIPPED
//   - soft bounce  → note only (temporary; the schedule may still retry)
//   - "stop"/opt-out reply → lead LOST + autopilot off + remaining touches SKIPPED
//   - genuine reply → autopilot off + remaining touches SKIPPED + a "Répondre" Task for Vadim
//                     (NEW→CONTACTED), so a human takes over instead of the autopilot.
// Each message is recorded by Message-ID (InboundMessage) and acted on exactly once.
// The poller never marks mail \Seen, so real replies stay unread in Gmail. Safe to run often.
//
// The Spam folder is also scanned (some "stop"/opt-outs land there and would otherwise be
// missed). Two extra guards apply to spam-sourced mail: (1) every action already requires the
// sender to match a known campaign lead — random spam can't trigger it; (2) delivery-failure
// reports (DSNs) found in Spam are ignored, since real bounces come from mailer-daemon into the
// INBOX and spam is full of fake "delivery failed" templates.

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireExternalToken } from '@/lib/external-auth';
import { fetchRecentMail, classifyInbound } from '@/lib/inbound';

export const runtime = 'nodejs';

function appendNote(existing: string | null, line: string): string {
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const entry = `[auto ${stamp}] ${line}`;
  return existing ? `${existing}\n${entry}` : entry;
}

async function skipPlannedEmail(leadId: string) {
  await prisma.leadTouch.updateMany({
    where: { leadId, channel: 'email', status: 'PLANNED' },
    data: { status: 'SKIPPED' },
  });
}

export async function POST(req: Request) {
  const fail = requireExternalToken(req);
  if (fail) return fail;

  let messages;
  try {
    messages = await fetchRecentMail(Number(process.env.INBOX_SINCE_DAYS || '3'), {
      includeSpam: true,
      spamCap: Number(process.env.SPAM_CAP || '80'),
    });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 200 });
  }

  const counts = { examined: 0, spamExamined: 0, skippedKnown: 0, bounceHard: 0, bounceSoft: 0, stop: 0, reply: 0, autoReply: 0, ignored: 0 };

  for (const m of messages) {
    counts.examined++;
    const fromSpam = m.source === 'SPAM';
    if (fromSpam) counts.spamExamined++;
    const origin = fromSpam ? ' (arrivé en Spam)' : '';
    const known = await prisma.inboundMessage.findUnique({ where: { messageId: m.messageId }, select: { id: true } });
    if (known) { counts.skippedKnown++; continue; }

    const c = classifyInbound(m);
    let kind = 'IGNORE';
    let leadId: string | null = null;

    if (c.type === 'AUTO_REPLY') {
      // Vacation / auto-responder / acknowledgement — recipient hasn't engaged.
      // Record it so we don't re-examine, but leave autopilot and schedule untouched.
      kind = 'AUTO_REPLY';
      counts.autoReply++;
    } else if (c.type === 'BOUNCE_HARD' || c.type === 'BOUNCE_SOFT') {
      // Honor delivery-failure reports only from the INBOX. Real bounces come from
      // mailer-daemon into the inbox; the Spam folder is full of fake "delivery failed"
      // templates, so a DSN sitting in Spam is not trusted to kill a lead.
      const rcpt = fromSpam ? null : c.rcpt;
      const lead = rcpt ? await prisma.lead.findFirst({ where: { email: rcpt } }) : null;
      if (lead) {
        leadId = lead.id;
        if (c.type === 'BOUNCE_HARD') {
          kind = 'BOUNCE_HARD';
          counts.bounceHard++;
          await prisma.lead.update({
            where: { id: lead.id },
            data: {
              autopilot: false,
              status: lead.status === 'WON' ? lead.status : 'LOST',
              notes: appendNote(lead.notes, `Hard bounce — ${rcpt} undeliverable. Autopilot off.`),
            },
          });
          await skipPlannedEmail(lead.id);
        } else {
          kind = 'BOUNCE_SOFT';
          counts.bounceSoft++;
          await prisma.lead.update({
            where: { id: lead.id },
            data: { notes: appendNote(lead.notes, `Soft bounce (temporaire) — ${rcpt}.`) },
          });
        }
      } else {
        counts.ignored++;
      }
    } else {
      // HUMAN
      const lead = m.fromAddr ? await prisma.lead.findFirst({ where: { email: m.fromAddr } }) : null;
      if (lead) {
        leadId = lead.id;
        if (c.isStop) {
          kind = 'STOP';
          counts.stop++;
          await prisma.lead.update({
            where: { id: lead.id },
            data: {
              autopilot: false,
              status: lead.status === 'WON' ? lead.status : 'LOST',
              notes: appendNote(lead.notes, `Opt-out ("stop") reçu${origin}. Autopilot off, LOST.`),
            },
          });
          await skipPlannedEmail(lead.id);
        } else {
          kind = 'REPLY';
          counts.reply++;
          await prisma.lead.update({
            where: { id: lead.id },
            data: {
              autopilot: false,
              status: lead.status === 'NEW' ? 'CONTACTED' : lead.status,
              notes: appendNote(lead.notes, `A répondu${origin}: "${c.snippet}"`),
            },
          });
          await skipPlannedEmail(lead.id);
          await prisma.task.create({
            data: {
              title: `Répondre: ${lead.venue ?? lead.name}${lead.city ? ` (${lead.city})` : ''}`,
              notes: `Réponse reçue par email${origin}:\n"${c.snippet}"`,
              dueAt: new Date(),
              channel: 'email',
              leadId: lead.id,
            },
          });
        }
      } else {
        counts.ignored++;
      }
    }

    await prisma.inboundMessage.create({
      data: { messageId: m.messageId, kind, fromAddr: m.fromAddr || null, subject: m.subject || null, leadId },
    });
  }

  return NextResponse.json({ ok: true, at: new Date().toISOString(), ...counts });
}
