// Remove the task/touch duplication for one-off sends (Ambassador, WhatsApp):
// a specific message is a DATED TOUCH, not a separate planner task. So we
//   1. delete this week's duplicate Ambassador + WhatsApp TASKS, and
//   2. give the corresponding TOUCHES a date (one per day) so they show up,
//      actionable, under their own channel — one row per chef, no duplicate.
// Daily LinkedIn/Instagram/email-review tasks stay (they're real cadence reminders).
// Runs in the CRM container. Prints ONLY counts. (Brussels June = CEST = UTC+2.)
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const delTasks = await prisma.task.deleteMany({
  where: { notes: { contains: '[wk-2026-06-08]' }, channel: { in: ['ambassador', 'whatsapp'] } },
});

// Ambassador invites — one chef per business day at 11:00 CEST (09:00 UTC).
const ambSchedule = [
  ['welcome@airfield.lu', 8],
  ['resto@airdutemps.be', 9],
  ['mls@mls.lu', 10],
  ['info@louis-linster.lu', 11],
  ['info@hotelgrandecloche.com', 12],
];
let ambDated = 0;
for (const [email, day] of ambSchedule) {
  const lead = await prisma.lead.findFirst({ where: { email }, select: { id: true } });
  if (!lead) continue;
  const r = await prisma.leadTouch.updateMany({
    where: { leadId: lead.id, kind: 'AMBASSADOR', status: 'PLANNED' },
    data: { scheduledFor: new Date(Date.UTC(2026, 5, day, 9, 0, 0)) },
  });
  ambDated += r.count;
}

// WhatsApp first messages — 14:00 CEST (12:00 UTC).
const waSchedule = [
  ['info@hotelgrandecloche.com', 9], // KLOK
  ['julien@julientraiteur.com', 11], // Traiteur Julien Cliquet
];
let waDated = 0;
for (const [email, day] of waSchedule) {
  const lead = await prisma.lead.findFirst({ where: { email }, select: { id: true } });
  if (!lead) continue;
  const r = await prisma.leadTouch.updateMany({
    where: { leadId: lead.id, kind: 'WA_MSG_1', status: 'PLANNED' },
    data: { scheduledFor: new Date(Date.UTC(2026, 5, day, 12, 0, 0)) },
  });
  waDated += r.count;
}

console.log(JSON.stringify({ deletedDuplicateTasks: delTasks.count, ambassadorTouchesDated: ambDated, whatsappTouchesDated: waDated }, null, 2));
await prisma.$disconnect();
