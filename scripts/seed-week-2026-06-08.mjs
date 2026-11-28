// Refresh the weekly outreach plan to the CURRENT week (Mon 2026-06-08 → Fri 2026-06-12).
// Deletes the stale [wk-2026-06-01] plan AND any prior [wk-2026-06-08] run, then recreates.
// Runs inside the CRM container. Prints ONLY summary counts.
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const MARK = '[wk-2026-06-08]';
const OLD_MARKS = ['[wk-2026-06-01]', '[wk-2026-06-08]'];

const at = (day, h) => new Date(`2026-06-${String(day).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00+02:00`);

const daily = [
  { channel: 'email',     title: "Review today's autopilot emails", notes: 'Autopilot sends cold + follow-ups automatically — skim what goes out and reply to any responses.', h: 9 },
  { channel: 'linkedin',  title: 'LinkedIn — send ~6 connection requests', notes: 'Keep the daily total to ~15–20 to stay within safe limits.', h: 9 },
  { channel: 'instagram', title: 'Instagram — send ~8 DMs to chefs & venues', notes: '', h: 10 },
];

// NOTE: Ambassador + WhatsApp are single specific messages → they live as DATED TOUCHES
// (see dedupe-ambassador-wa.mjs), NOT as duplicate planner tasks. Only the recurring daily
// cadence reminders are seeded here.
const specs = [];
for (let d = 8; d <= 12; d++) for (const t of daily) specs.push({ channel: t.channel, title: t.title, notes: t.notes, dueAt: at(d, t.h), email: null });

const del = await prisma.task.deleteMany({ where: { OR: OLD_MARKS.map((m) => ({ notes: { contains: m } })) } });

let created = 0, linked = 0;
for (const s of specs) {
  let leadId = null;
  if (s.email) {
    const lead = await prisma.lead.findFirst({ where: { email: s.email }, select: { id: true } });
    if (lead) { leadId = lead.id; linked++; }
  }
  const notes = `${s.notes ? s.notes + ' ' : ''}${MARK}`.trim();
  await prisma.task.create({ data: { title: s.title, notes, channel: s.channel, dueAt: s.dueAt, leadId } });
  created++;
}

console.log(JSON.stringify({ deletedOld: del.count, created, linked, week: 'Mon 2026-06-08 → Fri 2026-06-12' }, null, 2));
await prisma.$disconnect();
