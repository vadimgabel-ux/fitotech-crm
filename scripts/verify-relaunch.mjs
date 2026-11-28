// Read-only verification of the relaunch. Aggregates only — no row contents.
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const now = new Date();
const in7 = new Date(now.getTime() + 7 * 86400000);

const autopilot = Object.fromEntries(
  (await prisma.lead.groupBy({ by: ['autopilot'], _count: { _all: true } })).map((r) => [String(r.autopilot), r._count._all]),
);
const emailNext7 = await prisma.leadTouch.count({ where: { status: 'PLANNED', channel: 'email', scheduledFor: { gte: now, lte: in7 } } });
const emailNext7AutopilotSendable = await prisma.leadTouch.count({
  where: { status: 'PLANNED', channel: 'email', kind: { in: ['COLD_1', 'FOLLOWUP_2', 'FOLLOWUP_3'] }, scheduledFor: { gte: now, lte: in7 }, lead: { autopilot: true, email: { not: null } } },
});
const emailOverdue = await prisma.leadTouch.count({ where: { status: 'PLANNED', channel: 'email', scheduledFor: { lt: now } } });
const emailNoDate = await prisma.leadTouch.count({ where: { status: 'PLANNED', channel: 'email', scheduledFor: null } });
const cold1Hooked = await prisma.leadTouch.count({ where: { status: 'PLANNED', kind: 'COLD_1', channel: 'email', body: { contains: 'capsule' } } });
const cold1Total = await prisma.leadTouch.count({ where: { status: 'PLANNED', kind: 'COLD_1', channel: 'email' } });

console.log(JSON.stringify({
  serverNow: now.toISOString(),
  leadsByAutopilot: autopilot,
  cold1WithCapsuleHook: `${cold1Hooked}/${cold1Total}`,
  emailPlanned: { dueNext7days: emailNext7, autopilotSendableNext7: emailNext7AutopilotSendable, stillOverdue: emailOverdue, noDate: emailNoDate },
}, null, 2));
await prisma.$disconnect();
