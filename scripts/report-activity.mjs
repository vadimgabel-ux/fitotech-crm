// Read-only weekly activity report. Prints ONLY aggregate counts / category labels —
// no lead names, emails, or row contents. Runs inside the CRM container.
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const now = new Date();
const startOfToday = new Date(now); startOfToday.setHours(0, 0, 0, 0);
const dow = (startOfToday.getDay() + 6) % 7;            // Monday = 0
const thisMonday = new Date(startOfToday); thisMonday.setDate(thisMonday.getDate() - dow);
const lastMonday = new Date(thisMonday); thisMonday.setHours(0, 0, 0, 0); lastMonday.setDate(lastMonday.getDate() - 7);
const last7 = new Date(now.getTime() - 7 * 86400000);

const cnt = (label, n) => ({ label, n });

async function touchBreakdown(gte, lt) {
  const byChannel = await prisma.leadTouch.groupBy({ by: ['channel'], where: { status: 'SENT', sentAt: { gte, lt } }, _count: { _all: true } });
  const byKind = await prisma.leadTouch.groupBy({ by: ['kind'], where: { status: 'SENT', sentAt: { gte, lt } }, _count: { _all: true } });
  const total = byChannel.reduce((s, r) => s + r._count._all, 0);
  return {
    total,
    byChannel: Object.fromEntries(byChannel.map((r) => [r.channel, r._count._all])),
    byKind: Object.fromEntries(byKind.map((r) => [r.kind, r._count._all])),
  };
}

async function leadsCreated(gte, lt) {
  const total = await prisma.lead.count({ where: { createdAt: { gte, lt } } });
  const bySource = await prisma.lead.groupBy({ by: ['source'], where: { createdAt: { gte, lt } }, _count: { _all: true } });
  return { total, bySource: Object.fromEntries(bySource.map((r) => [r.source ?? '(none)', r._count._all])) };
}

async function window(label, gte, lt) {
  return {
    label,
    range: `${gte.toISOString().slice(0, 10)} → ${lt.toISOString().slice(0, 10)}`,
    sentTouches: await touchBreakdown(gte, lt),
    newLeads: await leadsCreated(gte, lt),
    tasksCreated: await prisma.task.count({ where: { createdAt: { gte, lt } } }),
    tasksCompleted: await prisma.task.count({ where: { doneAt: { gte, lt } } }),
  };
}

const report = {
  lastWeek: await window('Last full week (Mon–Sun)', lastMonday, thisMonday),
  last7days: await window('Last 7 days', last7, now),
  thisWeekSoFar: await window('This week so far', thisMonday, now),
  // Pipeline snapshot (current totals, no rows):
  pipeline: Object.fromEntries(
    (await prisma.lead.groupBy({ by: ['status'], _count: { _all: true } })).map((r) => [r.status, r._count._all]),
  ),
  openTasks: await prisma.task.count({ where: { done: false } }),
  plannedTouches: await prisma.leadTouch.count({ where: { status: 'PLANNED' } }),
};

console.log(JSON.stringify(report, null, 2));
await prisma.$disconnect();
