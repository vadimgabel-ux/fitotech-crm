// Cold campaign Oct 2026 — WAVE 4 (LU west suburbs + north/Nordstad/Ardennes/Mullerthal; verified
// own-site emails only). Same "€0 to start" FR email. Dedupe by email (findFirst + seen Set).
// Autopilot. Weekdays only, Nov 10 onward (CET +01:00), ~18/day spread across the day. Counts only.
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
LU|info@hotelheintz.lu|Hotel Heintz|Vianden|HOTEL
LU|info@hotelvictorhugo.lu|Hotel-Restaurant Victor Hugo|Vianden|HOTEL
LU|hpetry@pt.lu|Logis Hotel-Restaurant Petry|Vianden|HOTEL
LU|edenlac@pt.lu|Hotel Eden au Lac|Echternach|HOTEL
LU|info@hotel-belair.lu|Hotel Bel-Air Sport & Wellness|Echternach|WELLNESS
LU|hello@excellence-group.lu|Koener Hotel & Spa|Clervaux|HOTEL
LU|info@hotelducommerce.lu|Hotel-Restaurant du Commerce|Clervaux|HOTEL
LU|info@latabledeclervaux.lu|Restaurant La Table de Clervaux|Clervaux|FINE_DINING
LU|info@hotelmeyer.lu|Hotel Meyer|Beaufort|HOTEL
LU|info@aubergerustique.lu|Auberge Rustique|Beaufort|RESTAURANT
LU|info@hotel-de-la-sure.lu|Hotel de la Sûre|Esch-sur-Sûre|HOTEL
LU|conrad@lepostillon.lu|Hotel-Restaurant Le Postillon|Esch-sur-Sûre|HOTEL
LU|info@beimschlass.lu|Hotel-Restaurant Beim Schlass|Wiltz|HOTEL
LU|lecigalon@pt.lu|Hotel-Restaurant Le Cigalon|Mullerthal|HOTEL
LU|moien@heringermillen.lu|Heringer Millen|Mullerthal|CAFE
LU|dahm@pt.lu|Hotel-Restaurant Dahm|Erpeldange|HOTEL
LU|info@cocoonhotels.eu|Cocoon Hotel Belair|Bourscheid|HOTEL
LU|info@trail-inn.lu|Trail-Inn Natur & Sporthotel|Berdorf|HOTEL
LU|hotelkinnen@pt.lu|Hotel-Restaurant Kinnen|Berdorf|HOTEL
LU|restaurant@lamanufacture.lu|La Manufacture|Bertrange|FINE_DINING
LU|contact@bistronome.lu|Le Bistronome|Strassen|FINE_DINING
LU|info@ilmercato.lu|Il Mercato|Strassen|RESTAURANT
LU|info@raiskar.lu|Räiskär|Strassen|RESTAURANT
LU|contact@swagat.lu|Swagat|Strassen|RESTAURANT
LU|info@lezai.lu|Le Zai|Strassen|RESTAURANT
LU|welcome@mamerchalet.lu|Mamer Plage|Mamer|RESTAURANT
LU|contact@ladresse.lu|Là Dresse|Mamer|RESTAURANT
LU|cllang@pt.lu|Pavillon am Brill|Mamer|RESTAURANT
LU|info@latabledefrank.lu|La Table de Frank|Steinfort|RESTAURANT
LU|info@andervilla-brasserie.lu|An der Villa|Steinfort|RESTAURANT
LU|info@restaurantinsieme.lu|Insieme|Kehlen|RESTAURANT
LU|hello@maisonb.lu|Maison B|Bridel|RESTAURANT
LU|info@bridelerstuff.lu|Brideler Stuff|Bridel|RESTAURANT
LU|latradizione@pt.lu|La Tradizione|Leudelange|RESTAURANT
LU|contact@seyfichef-steakhouse.com|Seyfi Chef Steakhouse|Leudelange|RESTAURANT
LU|info@weidendall.com|Auberge-Restaurant Weidendall|Kopstal|HOTEL
LU|hello@schumanrestaurant.lu|Brasserie Schuman|Luxembourg|RESTAURANT
LU|info@le-sud.lu|Restaurant Le Sud|Luxembourg|FINE_DINING
LU|info@bigbeercompany.lu|Big Beer Company|Luxembourg|RESTAURANT
LU|info@bounewegerstuff.lu|Bouneweger Stuff|Luxembourg|RESTAURANT
LU|food.luxembourg@mamashelter.com|Mama Shelter Luxembourg|Luxembourg|HOTEL
LU|H1314@sofitel.com|Sofitel Luxembourg Europe|Luxembourg|HOTEL
LU|contact@chiche.lu|Chiche!|Luxembourg|RESTAURANT
LU|info@bacano.lu|Chez Bacano|Luxembourg|RESTAURANT
LU|H5555@sofitel.com|Sofitel Luxembourg Le Grand Ducal|Luxembourg|HOTEL
LU|hakiibelair@gmail.com|Hakii|Luxembourg|RESTAURANT
LU|info@oio.lu|OiO|Luxembourg|FINE_DINING
LU|H1930@accor.com|Novotel Luxembourg Kirchberg|Luxembourg|HOTEL
LU|info@zulu-blanc.lu|Zulu Blanc|Luxembourg|RESTAURANT
LU|info@hdg.lu|Hostellerie du Grünewald|Luxembourg|HOTEL
LU|moien@hlvp.lu|Villa Pétrusse|Luxembourg|HOTEL
LU|info@sieweburen.lu|Hôtel-Restaurant Sieweburen|Luxembourg|RESTAURANT
LU|info@parc-hotel.lu|Parc Hotel Alvisse|Luxembourg|HOTEL
LU|info@coque.lu|Coque — La Coquille|Luxembourg|WELLNESS
LU|reservation-lux@leroyal.com|Hotel Le Royal|Luxembourg|HOTEL
LU|contact@hotelcravat.lu|Grand Hôtel Cravat|Luxembourg|HOTEL
LU|info@hotelfrancais.lu|Hôtel Français|Luxembourg|HOTEL
LU|contact@notaro.lu|Notaro Ristorante|Luxembourg|RESTAURANT
LU|info@beet.lu|beet|Luxembourg|RESTAURANT
`;
const rows = DATA.trim().split('\n').map((l) => l.split('|'));

// Weekdays only (cron runs Mon-Fri). Nov 10-13 + Nov 16-17, ~18/day = 108 slots.
const bizDays = ['2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-16', '2026-11-17'];
const caps = [18, 18, 18, 18, 18, 18];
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

let created = 0, skippedExisting = 0, skippedDup = 0, slotIdx = 0, outOfSlots = 0;
const seen = new Set();
for (const [cc, email, venue, city, s] of rows) {
  const key = (email || '').trim().toLowerCase();
  if (!key) continue;
  if (seen.has(key)) { skippedDup++; continue; }
  seen.add(key);
  const existing = await prisma.lead.findFirst({ where: { email: key }, select: { id: true } });
  if (existing) { skippedExisting++; continue; }
  if (slotIdx >= slots.length) { outOfSlots++; continue; }
  const cold = slots[slotIdx++];
  const lead = await prisma.lead.create({ data: {
    venue, name: venue, city, country: 'Luxembourg',
    email: key, segment: seg(s), language: 'fr', source: 'Cold campaign oct-2026 w4',
    status: 'NEW', autopilot: true,
  } });
  await prisma.leadTouch.createMany({ data: [
    { leadId: lead.id, kind: 'COLD_1', channel: 'email', subject: SUBJ, body: COLD, scheduledFor: cold },
    { leadId: lead.id, kind: 'FOLLOWUP_2', channel: 'email', subject: RE, body: FU2, scheduledFor: new Date(cold.getTime() + 7 * DAY) },
    { leadId: lead.id, kind: 'FOLLOWUP_3', channel: 'email', subject: RE, body: FU3, scheduledFor: new Date(cold.getTime() + 14 * DAY) },
  ] });
  created++;
}
console.log(JSON.stringify({ totalRows: rows.length, created, skippedExisting, skippedDup, outOfSlots, firstSend: slots[0].toISOString(), lastSend: created ? slots[created - 1].toISOString() : null }, null, 2));
await prisma.$disconnect();
