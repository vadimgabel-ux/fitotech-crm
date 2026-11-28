// Cron runs Mon-Fri only, so any PLANNED email touch scheduled on Sat/Sun would pile up and
// burst on Monday. Shift each weekend-scheduled PLANNED email touch to the next Monday, keeping
// its time-of-day (so the within-day stagger is preserved and nothing bursts). Counts only.
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const DAY = 86400000;

const due = await prisma.leadTouch.findMany({
  where: { status: 'PLANNED', channel: 'email' },
  select: { id: true, scheduledFor: true },
});

let sat = 0, sun = 0, moved = 0;
for (const t of due) {
  const d = t.scheduledFor;
  const dow = d.getUTCDay(); // 0=Sun, 6=Sat (times are 08-14 UTC, same calendar day in UTC)
  let add = 0;
  if (dow === 6) { add = 2; sat++; }      // Sat -> Mon
  else if (dow === 0) { add = 1; sun++; } // Sun -> Mon
  if (!add) continue;
  await prisma.leadTouch.update({
    where: { id: t.id },
    data: { scheduledFor: new Date(d.getTime() + add * DAY) },
  });
  moved++;
}
console.log(JSON.stringify({ scanned: due.length, wasSaturday: sat, wasSunday: sun, moved }, null, 2));
await prisma.$disconnect();
