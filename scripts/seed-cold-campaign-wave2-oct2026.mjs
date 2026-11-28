// Cold campaign Oct 2026 — WAVE 2 (deepened LU + FR, dining venues only; pure wine-sales
// caves set aside as off-target). Same "€0 to start" email. Dedupe by email. Autopilot.
// Scheduled Oct 29-30 (post-DST, CET +01:00), ~15/day spread across the day. Counts only.
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const DAY = 86400000;

const SUBJ = 'Des micropousses coupées à la minute, dans votre cuisine';
const RE = 'Re: ' + SUBJ;
const COLD = `Bonjour,

La micropousse, c'est superbe à l'assiette — mais quelle contrainte : elle arrive déjà fatiguée, fane en deux jours, la moitié finit à la poubelle, et tout dépend du fournisseur.

Et si elle poussait directement chez vous ?

Le Fitotech M60 est un petit module qui cultive des micropousses de qualité gastronomique sur votre pass. On insère une cartouche, on coupe ce qu'il faut au dressage, on change — simple comme une capsule de café. Zéro livraison, zéro sachet fané, une fraîcheur qu'aucun fournisseur n'égale.

Et pour tester, rien à sortir : vous démarrez à 0 € — module, installation et formation inclus, vous ne payez que les cartouches. Je vous l'installe 14 jours à l'essai, vous cuisinez avec, vous jugez sur pièce.

Puis-je passer vous en déposer un ? 15 minutes, sans engagement.

Vadim Gabel — Fitotech (Luxembourg)
i@fitotech.lu · +352 691 192 129 · fitotech.lu/fr/m60

Pas intéressé ? Répondez « stop » et je ne vous recontacte plus.`;
const FU2 = `Bonjour, juste une relance : l'essai de 14 jours ne coûte rien et n'engage à rien — vous voyez concrètement ce que change une micropousse coupée à la minute, et vous démarrez à 0 €. Un créneau cette semaine pour que je vous en dépose un ? (Sinon un simple « stop » et j'arrête.)

Vadim`;
const FU3 = `Bonjour, je n'encombre pas davantage votre boîte. Si un jour la micropousse fraîche sur place vous intéresse, tout est ici : fitotech.lu/fr/m60, et je reste à un message. Merci pour votre temps !

Vadim`;
const seg = (s) => (['HOTEL', 'FINE_DINING', 'WELLNESS', 'RETAIL'].includes(s) ? s : 'OTHER');

const DATA = `
LU|iessen@koeppchen.lu|Restaurant-Auberge Koeppchen|Wormeldange|RESTAURANT
LU|contact@lamaisonlefevre.lu|La Maison Lefèvre|Esch-sur-Alzette|FINE_DINING
LU|info@foret.lu|Domaine La Forêt Hôtel-Restaurant-Spa|Remich|HOTEL
LU|mathesah@vo.lu|Restaurant Mathes|Ahn|RESTAURANT
LU|waistuff@domaineruppert.lu|Domaine Henri Ruppert Wäistuff|Schengen|RESTAURANT
LU|hotel@ecluse.lu|Hôtel-Restaurant de l'Écluse|Stadtbredimus|HOTEL
LU|nicodo@pt.lu|Le Bistrot Gourmand|Remerschen|RESTAURANT
LU|info@chezamado.lu|Chez Amado|Differdange|RESTAURANT
LU|info@hotel-du-parc.lu|Hôtel du Parc|Diekirch|HOTEL
LU|mail@kulturhuef.lu|Kulturhuef Bistro|Grevenmacher|RESTAURANT
LU|info@tourelle.lu|Restaurant An der Tourelle|Stadtbredimus|RESTAURANT
LU|info@savory.lu|Restaurant Savory|Grevenmacher|RESTAURANT
LU|info@beimalentuurm.lu|Beim Alen Tuurm|Mersch|RESTAURANT
FR|reservations@grandcafefoy.com|Le Grand Café Foy|Nancy|RESTAURANT
FR|info@lecapu.com|Le Capucin Gourmand|Nancy|FINE_DINING
FR|reservation@restaurant-transparence.fr|Transparence|Nancy|FINE_DINING
FR|contact@le27gambetta.fr|Le 27 Gambetta|Nancy|RESTAURANT
FR|avecamour.restaurant@gmail.com|Avec Amour|Terville|FINE_DINING
FR|lesetangs@wanadoo.fr|Les Étangs|Manom|RESTAURANT
FR|contact@restaurant-laforet.com|Restaurant La Forêt|Amnéville|FINE_DINING
FR|contactvillapompei@polethermal.com|Villa Pompéi|Amnéville|WELLNESS
FR|contactthermapolis@polethermal.com|Thermapolis|Amnéville|WELLNESS
FR|info@goldentulipamneville.com|Golden Tulip Amnéville|Amnéville|HOTEL
FR|laurent.brauer@restaurantlecarpediem.com|Le Carpe Diem|Thionville|RESTAURANT
FR|direction@lemondon.fr|Hôtel Le Mondon|Metz|HOTEL
FR|contact@lacouscoussiere.fr|Restaurant La Couscoussière|Metz|RESTAURANT
FR|info@au-detour.fr|Restaurant Au Détour|Metz|RESTAURANT
`;
const rows = DATA.trim().split('\n').map((l) => l.split('|'));

const bizDays = ['2026-10-29', '2026-10-30', '2026-10-31'];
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

let created = 0, skippedExisting = 0, skippedDup = 0, slotIdx = 0;
const seen = new Set();
for (const [cc, email, venue, city, s] of rows) {
  if (seen.has(email)) { skippedDup++; continue; }
  seen.add(email);
  const existing = await prisma.lead.findFirst({ where: { email }, select: { id: true } });
  if (existing) { skippedExisting++; continue; }
  const cold = slots[slotIdx++];
  const lead = await prisma.lead.create({ data: {
    venue, name: venue, city, country: cc === 'LU' ? 'Luxembourg' : 'France',
    email, segment: seg(s), language: 'fr', source: 'Cold campaign oct-2026 w2',
    status: 'NEW', autopilot: true,
  } });
  await prisma.leadTouch.createMany({ data: [
    { leadId: lead.id, kind: 'COLD_1', channel: 'email', subject: SUBJ, body: COLD, scheduledFor: cold },
    { leadId: lead.id, kind: 'FOLLOWUP_2', channel: 'email', subject: RE, body: FU2, scheduledFor: new Date(cold.getTime() + 7 * DAY) },
    { leadId: lead.id, kind: 'FOLLOWUP_3', channel: 'email', subject: RE, body: FU3, scheduledFor: new Date(cold.getTime() + 14 * DAY) },
  ] });
  created++;
}
console.log(JSON.stringify({ totalRows: rows.length, created, skippedExisting, skippedDup, firstSend: slots[0].toISOString(), lastSend: created ? slots[created - 1].toISOString() : null }, null, 2));
await prisma.$disconnect();
