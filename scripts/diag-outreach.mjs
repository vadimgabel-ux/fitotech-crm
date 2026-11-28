// Read-only diagnostic: why is outreach volume low? Aggregates only — no rows.
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const now = new Date();

const leadsByAutopilot = await prisma.lead.groupBy({ by: ['autopilot'], _count: { _all: true } });
const plannedByChannel = await prisma.leadTouch.groupBy({ by: ['channel'], where: { status: 'PLANNED' }, _count: { _all: true } });
const emailPlanned = await prisma.leadTouch.count({ where: { status: 'PLANNED', channel: 'email' } });
const emailNoDate = await prisma.leadTouch.count({ where: { status: 'PLANNED', channel: 'email', scheduledFor: null } });
const emailDueNow = await prisma.leadTouch.count({ where: { status: 'PLANNED', channel: 'email', scheduledFor: { lte: now } } });
const emailFuture = await prisma.leadTouch.count({ where: { status: 'PLANNED', channel: 'email', scheduledFor: { gt: now } } });
const emailDueAutopilot = await prisma.leadTouch.count({ where: { status: 'PLANNED', channel: 'email', scheduledFor: { lte: now }, lead: { autopilot: true, email: { not: null } } } });
const emailDueManual = await prisma.leadTouch.count({ where: { status: 'PLANNED', channel: 'email', scheduledFor: { lte: now }, lead: { autopilot: false, email: { not: null } } } });
const sentEver = await prisma.leadTouch.groupBy({ by: ['channel'], where: { status: 'SENT' }, _count: { _all: true } });
const skippedEver = await prisma.leadTouch.count({ where: { status: 'SKIPPED' } });

console.log(JSON.stringify({
  serverNow: now.toISOString(),
  leadsByAutopilot: Object.fromEntries(leadsByAutopilot.map((r) => [String(r.autopilot), r._count._all])),
  plannedByChannel: Object.fromEntries(plannedByChannel.map((r) => [r.channel, r._count._all])),
  email: { planned: emailPlanned, noDate: emailNoDate, dueNow: emailDueNow, future: emailFuture, dueNow_autopilotOn: emailDueAutopilot, dueNow_manual: emailDueManual },
  sentEver: Object.fromEntries(sentEver.map((r) => [r.channel, r._count._all])),
  skippedEver,
}, null, 2));
await prisma.$disconnect();
