// Day-1 verification for the Oct 2026 cold campaign. Counts only — no personal data.
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const now = new Date();
const sod = new Date(now); sod.setUTCHours(0, 0, 0, 0);
const eod = new Date(sod.getTime() + 86400000);
const campaign = { source: 'Cold campaign oct-2026' };

const sentToday = await prisma.leadTouch.count({ where: { status: 'SENT', kind: 'COLD_1', channel: 'email', sentAt: { gte: sod }, lead: campaign } });
const scheduledToday = await prisma.leadTouch.count({ where: { kind: 'COLD_1', channel: 'email', scheduledFor: { gte: sod, lt: eod }, lead: campaign } });
const stillPlannedOverdue = await prisma.leadTouch.count({ where: { status: 'PLANNED', kind: 'COLD_1', channel: 'email', scheduledFor: { lt: now }, lead: campaign } });
const allAutopilotEmailSentToday = await prisma.leadTouch.count({ where: { status: 'SENT', channel: 'email', sentAt: { gte: sod } } });
const campaignNowContacted = await prisma.lead.count({ where: { source: 'Cold campaign oct-2026', status: 'CONTACTED' } });

console.log(JSON.stringify({
  day: now.toISOString().slice(0, 10),
  campaignCold1SentToday: sentToday,
  campaignCold1ScheduledToday: scheduledToday,
  campaignCold1StillPlannedOverdue: stillPlannedOverdue,
  allAutopilotEmailSentToday,
  campaignLeadsNowContacted: campaignNowContacted,
}, null, 2));
await prisma.$disconnect();
