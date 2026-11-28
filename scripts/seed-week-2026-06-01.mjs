// Seed a concrete next-week outreach plan as planner Tasks (Mon 2026-06-01 → Fri 2026-06-05).
// Idempotent: every task carries the [wk-2026-06-01] marker in notes; we deleteMany on it first.
// Runs inside the CRM container (DATABASE_URL from env). Prints ONLY summary counts.
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const MARK = '[wk-2026-06-01]';

// Brussels in June = CEST (UTC+2).
const at = (day, h) => new Date(`2026-06-0${day}T${String(h).padStart(2, '0')}:00:00+02:00`);

// Daily checklist tasks, Mon–Fri.
const daily = [
  { channel: 'email',     title: "Review today's autopilot emails", notes: 'Autopilot sends cold + follow-ups automatically — skim what goes out and reply to any responses.', h: 9 },
  { channel: 'linkedin',  title: 'LinkedIn — send ~6 connection requests', notes: 'Keep the daily total to ~15–20 to stay within safe limits.', h: 9 },
  { channel: 'instagram', title: 'Instagram — send ~8 DMs to chefs & venues', notes: '', h: 10 },
];

const specs = [];
for (let d = 1; d <= 5; d++) {
  for (const t of daily) specs.push({ channel: t.channel, title: t.title, notes: t.notes, dueAt: at(d, t.h), email: null });
}

// Chef Ambassador invites — one per weekday. Linked to the lead if an email match exists.
const ambassadors = [
  { day: 1, chef: 'René Mathieu',        venue: 'La Distillerie',   email: 'welcome@airfield.lu' },
  { day: 2, chef: 'Sang Hoon Degeimbre', venue: "L'Air du Temps",   email: 'resto@airdutemps.be' },
  { day: 3, chef: 'Cyril Molard',        venue: 'Ma Langue Sourit', email: 'mls@mls.lu' },
  { day: 4, chef: 'Louis Linster',       venue: 'Louis',            email: 'info@louis-linster.lu' },
  { day: 5, chef: 'Florent Ladeyn',      venue: 'KLOK',             email: 'info@hotelgrandecloche.com' },
];
for (const a of ambassadors) {
  specs.push({ channel: 'ambassador', title: `Ambassador invite — ${a.chef} (${a.venue})`, notes: 'Personal note + sample offer; reference their cuisine.', dueAt: at(a.day, 11), email: a.email });
}

// WhatsApp — two targeted messages this week.
specs.push({ channel: 'whatsapp', title: 'WhatsApp — message KLOK (Florent Ladeyn)', notes: '', dueAt: at(2, 14), email: null });
specs.push({ channel: 'whatsapp', title: 'WhatsApp — message Traiteur Julien Cliquet', notes: '', dueAt: at(4, 14), email: 'julien@julientraiteur.com' });

const del = await prisma.task.deleteMany({ where: { notes: { contains: MARK } } });

let created = 0;
let linked = 0;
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

console.log(JSON.stringify({ deleted: del.count, created, linked, total_specs: specs.length }));
await prisma.$disconnect();
