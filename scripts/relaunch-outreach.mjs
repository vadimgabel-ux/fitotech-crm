// One-time outreach relaunch (runs INSIDE the CRM container; DATABASE_URL from env).
// Three write passes; prints ONLY aggregate counts (never row contents):
//   1. Autopilot — flip HOTEL/WELLNESS, emailed, non-ambassador leads to autopilot=true
//      (fine-dining chefs + ambassadors stay manual — relationship sells).
//   2. Capsule hook — inject a clean standalone capsule sentence into PLANNED COLD_1 emails,
//      anchored just before the trial offer. Idempotent (skips bodies already containing "capsule").
//   3. Date-shift — reschedule every PLANNED email touch into a fresh forward cadence
//      (~PER_DAY cold emails per business day, 09:30 CEST; FU2 = +7d, FU3 = +14d).
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const now = new Date();
const PER_DAY = 8;

// ---- 1. Autopilot ----------------------------------------------------------
const flip = await prisma.lead.updateMany({
  where: {
    autopilot: false, isAmbassador: false, email: { not: null },
    status: { in: ['NEW', 'CONTACTED'] }, segment: { in: ['HOTEL', 'WELLNESS'] },
  },
  data: { autopilot: true },
});

// ---- 2. Capsule hook into PLANNED COLD_1 -----------------------------------
// Prepend a full, natural sentence right before the trial-offer ask (consistent anchor).
const FR_INS = 'Le principe est simple comme une capsule de café : on insère la cartouche, on coupe à la minute, on change — sans fournisseur, sans livraison, sans gaspillage. ';
const EN_INS = 'The whole thing is as simple as a coffee capsule: slot the cartridge in, cut to the minute, swap it out — no supplier, no deliveries, no waste. ';
const DE_INS = 'Das Ganze ist so einfach wie eine Kaffeekapsel: Kartusche rein, minutenfrisch schneiden, tauschen — kein Lieferant, keine Lieferungen, kein Abfall. ';
const ANCHORS = [
  { find: 'Puis-je en déposer un pour un essai gratuit de 30 jours', ins: FR_INS },
  { find: 'Seriez-vous ouvert à un essai gratuit de 30 jours', ins: FR_INS },
  { find: 'Could I drop one off for a free 30-day trial', ins: EN_INS },
  { find: 'Open to a free 30-day trial', ins: EN_INS },
  { find: 'Darf ich eines für einen kostenlosen 30-Tage-Test', ins: DE_INS },
];
const cold = await prisma.leadTouch.findMany({
  where: { status: 'PLANNED', kind: 'COLD_1', channel: 'email' },
  select: { id: true, body: true },
});
let hookUpdated = 0, hookSkipped = 0, hookNoMatch = 0;
for (const t of cold) {
  if (!t.body) { hookNoMatch++; continue; }
  const lower = t.body.toLowerCase();
  if (lower.includes('capsule') || lower.includes('kapsel')) { hookSkipped++; continue; }
  const a = ANCHORS.find((x) => t.body.includes(x.find));
  if (!a) { hookNoMatch++; continue; }
  const nb = t.body.replace(a.find, a.ins + a.find);
  await prisma.leadTouch.update({ where: { id: t.id }, data: { body: nb } });
  hookUpdated++;
}

// ---- 3. Date-shift ---------------------------------------------------------
const startOfDay = (d) => { const x = new Date(d); x.setUTCHours(0, 0, 0, 0); return x; };
function businessDaySlot(n) { // n=0 → first business day from tomorrow, at 07:30 UTC (=09:30 CEST)
  let d = startOfDay(now), count = -1;
  while (true) {
    d = new Date(d.getTime() + 86400000);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) { count++; if (count === n) break; }
  }
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 7, 30, 0));
}
const leadsWithTouches = await prisma.lead.findMany({
  where: { touches: { some: { status: 'PLANNED', channel: 'email', kind: { in: ['COLD_1', 'FOLLOWUP_2', 'FOLLOWUP_3'] } } } },
  select: {
    id: true,
    touches: {
      where: { status: 'PLANNED', channel: 'email', kind: { in: ['COLD_1', 'FOLLOWUP_2', 'FOLLOWUP_3'] } },
      select: { id: true, kind: true },
    },
  },
  orderBy: { createdAt: 'asc' },
});
let rescheduled = 0, idx = 0;
for (const lead of leadsWithTouches) {
  const coldDay = businessDaySlot(Math.floor(idx / PER_DAY));
  idx++;
  for (const t of lead.touches) {
    const when = t.kind === 'COLD_1' ? coldDay
      : t.kind === 'FOLLOWUP_2' ? new Date(coldDay.getTime() + 7 * 86400000)
      : new Date(coldDay.getTime() + 14 * 86400000);
    await prisma.leadTouch.update({ where: { id: t.id }, data: { scheduledFor: when } });
    rescheduled++;
  }
}

console.log(JSON.stringify({
  autopilotFlipped: flip.count,
  coldHook: { scanned: cold.length, updated: hookUpdated, alreadyHadHook: hookSkipped, noMatch: hookNoMatch },
  dateShift: {
    leads: leadsWithTouches.length, touchesRescheduled: rescheduled, perBusinessDay: PER_DAY,
    firstSlot: businessDaySlot(0).toISOString(),
    lastColdSlot: businessDaySlot(Math.max(0, Math.floor((leadsWithTouches.length - 1) / PER_DAY))).toISOString(),
  },
}, null, 2));
await prisma.$disconnect();
