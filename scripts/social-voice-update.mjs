// Push the new "capsule" voice into EXISTING PLANNED social/ambassador touches in the DB.
// Runs in the CRM container. Prints ONLY aggregate counts (no row contents).
//   - LinkedIn: deterministic substring swaps of the product clause (keeps the bespoke hook).
//   - Instagram / WhatsApp: full body regenerated from the language template (no bespoke text).
//   - Ambassador: regenerated from template, matched by chef email.
// Idempotent: LI swaps disappear after applying; IG/WA/AMB always set the canonical new body.
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

// ---- LinkedIn product-clause swaps (find → replace), all languages ----------
const LI_SWAPS = [
  // LI_CONNECT (length-safe: new clause is shorter)
  ['un module qui cultive des micropousses sur place, cueillies à la minute',
   'des micropousses cultivées sur place, simple comme une capsule de café'],
  ['a module that grows microgreens on-site, cut minutes before plating',
   'microgreens grown on-site, simple as a coffee capsule'],
  ['ein Modul, das Microgreens vor Ort zieht, in Minuten geerntet',
   'Microgreens vor Ort gezogen, einfach wie eine Kaffeekapsel'],
  // LI_DM_1
  ['le M60 cultive des micropousses de qualité resto directement chez vous, cueillies quelques minutes avant le dressage',
   "le M60, c'est des micropousses de qualité resto cultivées chez vous, simple comme une capsule de café — on insère la cartouche, on coupe à la minute, on change"],
  ['the M60 grows restaurant-grade microgreens in your kitchen, harvested minutes before plating',
   'the M60 grows restaurant-grade microgreens in your kitchen, simple as a coffee capsule — slot the cartridge, cut to the minute, swap it out'],
  ['Das M60 zieht Microgreens in Restaurantqualität in Ihrer Küche, in Minuten geerntet',
   'Das M60 zieht Microgreens in Restaurantqualität in Ihrer Küche, einfach wie eine Kaffeekapsel — Kartusche rein, minutenfrisch schneiden, tauschen'],
  // LI_DM_2 (nudge — fold in the "cut to the minute" idea)
  ['sans engagement — vous jugez sur pièce',
   'sans engagement — vous coupez vos micropousses à la minute et vous jugez sur pièce'],
  ['no commitment — you judge for yourself',
   'no commitment — cut your own microgreens to the minute and judge for yourself'],
  ['unverbindlich — Sie urteilen selbst',
   'unverbindlich — Microgreens minutenfrisch geschnitten, Sie urteilen selbst'],
];

// ---- Instagram / WhatsApp canonical new bodies ------------------------------
const IG_DM1 = {
  fr: `Bonjour 👋 Vadim, de Fitotech (Luxembourg). On fait le M60 : des micropousses cultivées directement en cuisine, simple comme une capsule de café — on coupe à la minute, on change la cartouche. Zéro livraison, zéro gaspillage. Votre travail me parle beaucoup. Ouvert à un essai gratuit de 30 jours, sans engagement ? 🌱`,
  en: `Hi 👋 Vadim from Fitotech (Luxembourg). We make the M60 — microgreens grown right in your kitchen, simple as a coffee capsule: slot the cartridge, cut to the minute, swap it out. No deliveries, no waste. I really admire your work. Open to a free 30-day trial, no commitment? 🌱`,
  de: `Hallo 👋 Vadim von Fitotech (Luxemburg). Wir bauen den M60 — Microgreens direkt in Ihrer Küche, einfach wie eine Kaffeekapsel: Kartusche rein, minutenfrisch ernten, tauschen. Keine Lieferungen, kein Abfall. Ihre Arbeit begeistert mich. Offen für einen kostenlosen 30-Tage-Test, unverbindlich? 🌱`,
};
const IG_DM2 = {
  fr: `Petit rappel 🙂 un M60 en test 30 jours dans votre cuisine, sans engagement — vos micropousses coupées à la minute, vous jugez sur pièce. Ça vous tenterait ? Tout est ici : fitotech.lu/fr/m60`,
  en: `Quick nudge 🙂 a 30-day M60 trial in your kitchen, no commitment — your microgreens cut to the minute, judge for yourself. Worth a look? Everything's at fitotech.lu/m60`,
  de: `Kurze Erinnerung 🙂 ein 30-Tage-M60-Test in Ihrer Küche, unverbindlich — Microgreens minutenfrisch geschnitten, urteilen Sie selbst. Interesse? Alles hier: fitotech.lu/de/m60`,
};
const WA1 = {
  fr: `Bonjour, Vadim de Fitotech (Luxembourg) — pardon pour le message direct. On fait le M60 : des micropousses cultivées directement en cuisine, simple comme une capsule de café — on coupe à la minute, on change la cartouche. Ouvert à un essai gratuit de 30 jours, sans engagement ? Si ce n'est pas le moment, dites-le moi et je n'insiste pas 🙂`,
  en: `Hi, this is Vadim from Fitotech (Luxembourg) — sorry for the direct message. We make the M60: microgreens grown right in your kitchen, simple as a coffee capsule — cut to the minute, swap the cartridge. Open to a free 30-day trial, no commitment? If now's not the time, just say so and I won't push 🙂`,
};
const WA2 = {
  fr: `Petit rappel rapide 🙂 un M60 en test 30 jours dans votre cuisine, sans engagement — vos micropousses coupées à la minute. Tout est ici : fitotech.lu/fr/m60. Bonne journée !`,
  en: `Quick nudge 🙂 a 30-day M60 trial in your kitchen, no commitment — your microgreens cut to the minute. Everything's here: fitotech.lu/m60. Have a great day!`,
};
const pickLang = (l, allowed) => (allowed.includes(l) ? l : 'en');

// ---- Ambassador canonical new body, matched by chef email -------------------
const ambBody = (first, rec) => `Bonjour ${first},

${rec}

Je me permets de vous écrire personnellement. Chez Fitotech (Luxembourg), nous avons conçu le M60 : des micropousses cultivées directement en cuisine, simple comme une capsule de café — on insère la cartouche, on coupe à la minute, on change. Fraîcheur maximale, zéro livraison, traçabilité totale.

Nous ouvrons un cercle restreint de « Chefs Ambassadeurs » : quelques chefs dont le travail incarne le produit vivant et la durabilité. Concrètement, je vous propose :

• un M60 installé gratuitement dans votre cuisine pour un pilote de quelques semaines, sans engagement ;
• la co-création d'un mélange de micropousses « signature » selon votre goût ;
• et, uniquement si le résultat vous convainc, votre retour et votre nom comme référence.

Aucune obligation d'achat, aucun argumentaire : je souhaite simplement mettre l'outil entre les mains de chefs que je respecte, et apprendre de vous.

Seriez-vous ouvert à un échange de 15 minutes — ou à ce que je passe installer un module à l'essai ?

Bien à vous,
Vadim Gabel
Fitotech — fitotech.lu/fr/m60`;
const AMB = {
  'welcome@airfield.lu': ['René', "Votre cuisine végétale à Fields et votre Étoile Verte forcent l'admiration — peu de chefs portent le végétal aussi haut, et c'est exactement l'univers dans lequel le M60 prend tout son sens."],
  'resto@airdutemps.be': ['Sang Hoon', "Vos potagers et votre Étoile Verte à L'air du Temps incarnent précisément la cuisine que nous admirons : le produit vivant, cueilli au plus près du dressage."],
  'mls@mls.lu': ['Cyril', "Vos deux étoiles et votre distinction Verte à Ma Langue Sourit témoignent d'une exigence rare sur le produit — celle qui nous a poussés à concevoir le M60."],
  'info@louis-linster.lu': ['Louis', "Votre titre Gault&Millau et vos deux étoiles sont impressionnants, et votre rapport au produit local résonne pleinement avec ce que nous construisons."],
  'info@hotelgrandecloche.com': ['Florent', "Votre « terroirism » zéro-kilomètre à KLOK est exactement la philosophie que sert le M60 : le plus local possible, cueilli sur place, à la minute."],
};

// ---- Apply ------------------------------------------------------------------
const touches = await prisma.leadTouch.findMany({
  where: {
    status: 'PLANNED',
    OR: [
      { channel: { in: ['linkedin', 'instagram', 'whatsapp'] } },
      { kind: 'AMBASSADOR' },
    ],
  },
  select: { id: true, kind: true, channel: true, body: true, lead: { select: { language: true, email: true } } },
});

let li = 0, ig = 0, wa = 0, amb = 0, ambNoMatch = 0, unchanged = 0;
for (const t of touches) {
  const lang = t.lead?.language ?? 'en';
  if (t.channel === 'linkedin') {
    let b = t.body ?? '';
    for (const [find, rep] of LI_SWAPS) if (b.includes(find)) b = b.split(find).join(rep);
    if (b !== t.body) { await prisma.leadTouch.update({ where: { id: t.id }, data: { body: b } }); li++; }
    else unchanged++;
  } else if (t.kind === 'IG_DM_1') {
    await prisma.leadTouch.update({ where: { id: t.id }, data: { body: IG_DM1[pickLang(lang, ['fr', 'en', 'de'])] } }); ig++;
  } else if (t.kind === 'IG_DM_2') {
    await prisma.leadTouch.update({ where: { id: t.id }, data: { body: IG_DM2[pickLang(lang, ['fr', 'en', 'de'])] } }); ig++;
  } else if (t.kind === 'WA_MSG_1') {
    await prisma.leadTouch.update({ where: { id: t.id }, data: { body: WA1[pickLang(lang, ['fr', 'en'])] } }); wa++;
  } else if (t.kind === 'WA_MSG_2') {
    await prisma.leadTouch.update({ where: { id: t.id }, data: { body: WA2[pickLang(lang, ['fr', 'en'])] } }); wa++;
  } else if (t.kind === 'AMBASSADOR') {
    const m = AMB[t.lead?.email ?? ''];
    if (m) { await prisma.leadTouch.update({ where: { id: t.id }, data: { body: ambBody(m[0], m[1]) } }); amb++; }
    else ambNoMatch++;
  }
}

console.log(JSON.stringify({ scanned: touches.length, linkedinSwapped: li, linkedinUnchanged: unchanged, instagramRegen: ig, whatsappRegen: wa, ambassadorRegen: amb, ambassadorNoMatch: ambNoMatch }, null, 2));
await prisma.$disconnect();
