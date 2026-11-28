// Re-warm June leads with the new "€0 to start" offer. Re-arms their EXISTING email touches
// (COLD_1/FU2/FU3) with a re-engagement message + fresh dates (Oct 27-29), autopilot on.
// Excludes: ambassadors, leads already in a LinkedIn conversation, WON/LOST, no-email, Germany
// (Germany goes via LinkedIn/visits, not email). Prints counts only.
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const DAY = 86400000;

const SUBJ = { fr: "L'offre M60 a changé — 0 € pour démarrer", en: 'The M60 offer changed — €0 to start' };
const RE = { fr: "Re: L'offre M60 a changé — 0 € pour démarrer", en: 'Re: The M60 offer changed — €0 to start' };
const COLD = {
  fr: `Bonjour,

Je me permets de revenir vers vous au sujet du Fitotech M60 — le petit module qui cultive des micropousses fraîches directement en cuisine, coupées à la minute, simple comme une capsule de café.

On a changé l'offre, et je pense qu'elle lève le dernier frein : vous démarrez maintenant à 0 €. Module, installation et formation inclus — vous ne payez que les cartouches (15 €). Toujours avec 14 jours d'essai gratuit en cuisine.

Si c'était une question de budget ou de timing, c'est peut-être le bon moment. Puis-je passer vous en déposer un ? 15 minutes, sans engagement.

Vadim Gabel — Fitotech (Luxembourg)
i@fitotech.lu · +352 691 192 129 · fitotech.lu/fr/m60

Pas intéressé ? Répondez « stop » et je n'insiste plus.`,
  en: `Hello,

I'm circling back about the Fitotech M60 — the little module that grows fresh microgreens right in your kitchen, cut to the minute, simple as a coffee capsule.

We've changed the offer, and I think it removes the last hurdle: you now start at €0. Module, installation and training included — you only pay for cartridges (€15). Still with a free 14-day in-kitchen trial.

If it was ever a question of budget or timing, now might be the moment. Can I drop one off? 15 minutes, no commitment.

Vadim Gabel — Fitotech (Luxembourg)
i@fitotech.lu · +352 691 192 129 · fitotech.lu/m60

Not interested? Reply "stop" and I'll leave it.`,
};
const FU2 = {
  fr: `Bonjour, un dernier mot : avec le démarrage à 0 € et l'essai gratuit de 14 jours, tester le M60 ne coûte plus rien. Si le moment est meilleur que ce printemps, je passe quand vous voulez. (Sinon « stop » et j'arrête.)

Vadim`,
  en: `Hi — one last word: with the €0 start and the free 14-day trial, trying the M60 costs nothing now. If the timing is better than this spring, I'll come by whenever suits. (Or just reply "stop".)

Vadim`,
};
const FU3 = {
  fr: `Bonjour, je n'insiste plus. Tout reste ici en cas de besoin : fitotech.lu/fr/m60. Merci, et belle saison !

Vadim`,
  en: `Hi — I'll leave it there. It's all here if ever useful: fitotech.lu/m60. Thanks, and have a great season!

Vadim`,
};
const L = (x) => (x === 'en' ? 'en' : 'fr');

// Pacing: Oct 27-29 (post-DST, CET +01:00), ~15/day spread across the day.
const bizDays = ['2026-10-27', '2026-10-28', '2026-10-29'];
const caps = [15, 15, 15];
const slots = [];
for (let d = 0; d < bizDays.length; d++) {
  const n = caps[d];
  for (let k = 0; k < n; k++) {
    const mins = 540 + (n > 1 ? Math.round((k * 420) / (n - 1)) : 0);
    const hh = String(Math.floor(mins / 60)).padStart(2, '0');
    const mm = String(mins % 60).padStart(2, '0');
    slots.push(new Date(`${bizDays[d]}T${hh}:${mm}:00+01:00`));
  }
}

const leads = await prisma.lead.findMany({
  where: {
    source: { contains: 'batch' },
    email: { not: null },
    status: { notIn: ['WON', 'LOST'] },
    isAmbassador: false,
    linkedinAccepted: false,
    NOT: { country: 'Germany' },
  },
  select: { id: true, language: true },
  orderBy: { createdAt: 'asc' },
});

let rearmed = 0, touches = 0, slotIdx = 0, outOfSlots = 0;
for (const lead of leads) {
  if (slotIdx >= slots.length) { outOfSlots++; continue; }
  const cold = slots[slotIdx++];
  const lang = L(lead.language);
  await prisma.lead.update({ where: { id: lead.id }, data: { autopilot: true } });
  const set = async (kind, body, subject, when) => {
    const r = await prisma.leadTouch.updateMany({
      where: { leadId: lead.id, kind, channel: 'email' },
      data: { status: 'PLANNED', sentAt: null, subject, body, scheduledFor: when },
    });
    touches += r.count;
  };
  await set('COLD_1', COLD[lang], SUBJ[lang], cold);
  await set('FOLLOWUP_2', FU2[lang], RE[lang], new Date(cold.getTime() + 7 * DAY));
  await set('FOLLOWUP_3', FU3[lang], RE[lang], new Date(cold.getTime() + 14 * DAY));
  rearmed++;
}
console.log(JSON.stringify({ eligibleLeads: leads.length, rearmed, touchesUpdated: touches, outOfSlots, firstSend: slots[0].toISOString(), lastSend: rearmed ? slots[rearmed - 1].toISOString() : null }, null, 2));
await prisma.$disconnect();
