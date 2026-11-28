// One-off remediation: the first process-inbox run misclassified Schuman Restaurant's
// vacation auto-responder as a genuine REPLY (before AUTO_REPLY detection was added),
// which wrongly turned off autopilot, SKIPPED the follow-ups, and created a "Répondre" task.
// Revert all of that, and delete the InboundMessage record so the next poll re-examines the
// auto-reply and classifies it correctly (AUTO_REPLY → no action). Counts only.
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const EMAIL = 'hello@schumanrestaurant.lu';

const lead = await prisma.lead.findFirst({ where: { email: EMAIL } });
if (!lead) { console.log(JSON.stringify({ error: 'lead not found' })); await prisma.$disconnect(); process.exit(0); }

// 1) re-enable autopilot; strip the auto-appended "A répondu" note line
const cleanedNotes = (lead.notes || '')
  .split('\n')
  .filter((l) => !/^\[auto .*\] A répondu:/.test(l))
  .join('\n') || null;
await prisma.lead.update({ where: { id: lead.id }, data: { autopilot: true, notes: cleanedNotes } });

// 2) restore the follow-ups that were wrongly skipped (status stays CONTACTED — COLD_1 was really sent)
const restored = await prisma.leadTouch.updateMany({
  where: { leadId: lead.id, channel: 'email', status: 'SKIPPED' },
  data: { status: 'PLANNED' },
});

// 3) delete the bogus task
const tasks = await prisma.task.deleteMany({ where: { leadId: lead.id, title: { startsWith: 'Répondre:' } } });

// 4) forget the processed record so the fixed poller re-examines it as AUTO_REPLY
const inbound = await prisma.inboundMessage.deleteMany({ where: { fromAddr: EMAIL } });

console.log(JSON.stringify({
  lead: lead.venue, autopilotRestored: true,
  touchesRestoredToPlanned: restored.count, tasksDeleted: tasks.count, inboundRecordsDeleted: inbound.count,
}, null, 2));
await prisma.$disconnect();
