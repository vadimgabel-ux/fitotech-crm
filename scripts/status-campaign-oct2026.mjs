// Full campaign status — all waves + inbound. Aggregates/counts only.
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const now = new Date();
const sod = new Date(now); sod.setUTCHours(0, 0, 0, 0);
const eod = new Date(sod.getTime() + 86400000);
const CAMP = { source: { contains: 'Cold campaign oct-2026' } };

// Outbound
const leadsByStatus = await prisma.lead.groupBy({ by: ['status'], where: CAMP, _count: true });
const autopilotOn = await prisma.lead.count({ where: { ...CAMP, autopilot: true } });
const c1 = { channel: 'email', kind: 'COLD_1', lead: CAMP };
const cold1ByStatus = await prisma.leadTouch.groupBy({ by: ['status'], where: c1, _count: true });
const sentToday = await prisma.leadTouch.count({ where: { ...c1, status: 'SENT', sentAt: { gte: sod, lt: eod } } });
const overdue = await prisma.leadTouch.count({ where: { channel: 'email', status: 'PLANNED', scheduledFor: { lt: now }, lead: { ...CAMP, autopilot: true } } });
const allEmailByStatus = await prisma.leadTouch.groupBy({ by: ['status'], where: { channel: 'email', lead: CAMP }, _count: true });
const nextSend = await prisma.leadTouch.aggregate({ where: { channel: 'email', status: 'PLANNED', lead: { ...CAMP, autopilot: true } }, _min: { scheduledFor: true }, _max: { scheduledFor: true } });

// Inbound
const inboundByKind = await prisma.inboundMessage.groupBy({ by: ['kind'], _count: true });
const openReplyTasks = await prisma.task.count({ where: { done: false, title: { startsWith: 'Répondre:' } } });

console.log(JSON.stringify({
  now: now.toISOString(),
  leadsByStatus: Object.fromEntries(leadsByStatus.map((r) => [r.status, r._count])),
  campaignLeads: leadsByStatus.reduce((a, r) => a + r._count, 0),
  autopilotOn,
  cold1ByStatus: Object.fromEntries(cold1ByStatus.map((r) => [r.status, r._count])),
  cold1SentToday: sentToday,
  allEmailTouchesByStatus: Object.fromEntries(allEmailByStatus.map((r) => [r.status, r._count])),
  overduePlannedStuck: overdue,
  nextPlannedSend: nextSend._min.scheduledFor,
  lastPlannedSend: nextSend._max.scheduledFor,
  inboundByKind: Object.fromEntries(inboundByKind.map((r) => [r.kind, r._count])),
  openReplyTasks,
}, null, 2));
await prisma.$disconnect();
