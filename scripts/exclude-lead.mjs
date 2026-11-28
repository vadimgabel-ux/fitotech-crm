// Manually exclude a lead from the campaign (e.g. a "stop" that landed in Spam, which the
// INBOX-only poller never saw). Sets autopilot off + LOST, cancels remaining PLANNED email
// touches, appends a note. Counts only.
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const EMAIL = 'contact@hotel-restaurant-lacharbonnade.lu';
const REASON = 'Opt-out ("stop") reçu (arrivé en Spam). Autopilot off, LOST.';

const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
const lead = await prisma.lead.findFirst({ where: { email: EMAIL } });
if (!lead) {
  console.log(JSON.stringify({ email: EMAIL, found: false }));
} else {
  const notes = (lead.notes ? lead.notes + '\n' : '') + `[auto ${stamp}] ${REASON}`;
  await prisma.lead.update({
    where: { id: lead.id },
    data: { autopilot: false, status: lead.status === 'WON' ? lead.status : 'LOST', notes },
  });
  const skipped = await prisma.leadTouch.updateMany({
    where: { leadId: lead.id, channel: 'email', status: 'PLANNED' },
    data: { status: 'SKIPPED' },
  });
  const byStatus = await prisma.leadTouch.groupBy({ by: ['status'], where: { leadId: lead.id, channel: 'email' }, _count: true });
  console.log(JSON.stringify({
    email: EMAIL, found: true, venue: lead.venue, city: lead.city,
    nowStatus: 'LOST', autopilot: false, touchesCancelled: skipped.count,
    touchesByStatus: Object.fromEntries(byStatus.map((r) => [r.status, r._count])),
  }, null, 2));
}
await prisma.$disconnect();
