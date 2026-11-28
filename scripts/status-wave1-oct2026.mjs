// Wave 1 status report (source 'Cold campaign oct-2026'). Aggregates/counts only — no rows.
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const now = new Date();
const sod = new Date(now); sod.setUTCHours(0, 0, 0, 0);
const eod = new Date(sod.getTime() + 86400000);
const W1 = { source: 'Cold campaign oct-2026' };

const leads = await prisma.lead.count({ where: W1 });
const leadsByStatus = await prisma.lead.groupBy({ by: ['status'], where: W1, _count: true });

const c1 = { kind: 'COLD_1', channel: 'email', lead: W1 };
const cold1ByStatus = await prisma.leadTouch.groupBy({ by: ['status'], where: c1, _count: true });
const cold1SentToday = await prisma.leadTouch.count({ where: { ...c1, status: 'SENT', sentAt: { gte: sod, lt: eod } } });
const cold1ScheduledToday = await prisma.leadTouch.count({ where: { ...c1, scheduledFor: { gte: sod, lt: eod } } });
const cold1Overdue = await prisma.leadTouch.count({ where: { ...c1, status: 'PLANNED', scheduledFor: { lt: now } } });

const fu2Sent = await prisma.leadTouch.count({ where: { kind: 'FOLLOWUP_2', channel: 'email', status: 'SENT', lead: W1 } });
const fu3Sent = await prisma.leadTouch.count({ where: { kind: 'FOLLOWUP_3', channel: 'email', status: 'SENT', lead: W1 } });

// firstSent timestamp (min sentAt) via aggregate
const firstSent = await prisma.leadTouch.aggregate({ where: { ...c1, status: 'SENT' }, _min: { sentAt: true }, _max: { sentAt: true } });

console.log(JSON.stringify({
  now: now.toISOString(),
  wave1Leads: leads,
  leadsByStatus: Object.fromEntries(leadsByStatus.map((r) => [r.status, r._count])),
  cold1ByStatus: Object.fromEntries(cold1ByStatus.map((r) => [r.status, r._count])),
  cold1SentToday,
  cold1ScheduledToday,
  cold1StillPlannedOverdue: cold1Overdue,
  followupsSent: { fu2: fu2Sent, fu3: fu3Sent },
  cold1FirstSentAt: firstSent._min.sentAt,
  cold1LastSentAt: firstSent._max.sentAt,
}, null, 2));
await prisma.$disconnect();
