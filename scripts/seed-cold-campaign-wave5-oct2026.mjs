// Cold campaign Oct 2026 — WAVE 5 (France deepening: frontalier border belt + Metz metro +
// Nancy metro; verified own-site emails only). Same "€0 to start" FR email. Dedupe by email.
// Autopilot. Weekdays only, Nov 12 onward (CET +01:00), ~12/day to sit gently alongside the
// running follow-ups. Counts only.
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
FR|contact@lamaisondansleparc.com|La Maison dans le Parc|Nancy|FINE_DINING
FR|reservation@racine-nancy.com|Racine|Nancy|FINE_DINING
FR|lerestaurantvfour@gmail.com|Le V'Four|Nancy|FINE_DINING
FR|contact@limpromptu.com|L'Impromptu|Nancy|FINE_DINING
FR|contact@les-pissenlits.com|Les Pissenlits|Nancy|RESTAURANT
FR|contact@excelsior-nancy.fr|Brasserie Excelsior|Nancy|RESTAURANT
FR|contact@maisondemyon.com|Maison de Myon|Nancy|HOTEL
FR|contact@hoteldeguise.com|Hôtel de Guise|Nancy|HOTEL
FR|contact@hotel-litteraire-stendhal.com|Hôtel Littéraire Stendhal|Nancy|HOTEL
FR|adomenil@relaischateaux.com|Château d'Adoménil|Rehainviller|HOTEL
FR|rest.floreal@wanadoo.fr|Le Floréal|Lunéville|RESTAURANT
FR|lepetitgourmandin@orange.fr|Le Petit Gourmandin|Pont-à-Mousson|RESTAURANT
FR|accueil@hotel-aster.fr|Hôtel Aster - Aux Arcades|Briey|HOTEL
FR|info@quaidessaveurs.com|Quai des Saveurs|Hagondange|FINE_DINING
FR|info@latabledoscar.fr|La Table d'Oscar|Longwy|RESTAURANT
FR|noney@wanadoo.fr|Lemmy's|Longwy|RESTAURANT
FR|atelierdudelice@orange.fr|L'Atelier du Délice|Longwy|RESTAURANT
FR|lesquisse-restaurant@orange.fr|L'Esquisse|Briey|RESTAURANT
FR|charolais-grill@orange.fr|Le Charolais Grill|Mondelange|RESTAURANT
FR|leprestanciel@gmail.com|Le Prestanciel|Jarny|RESTAURANT
FR|rotisserie.le.gaulois@gmail.com|Rôtisserie Le Gaulois|Hayange|RESTAURANT
FR|lacigognedu54@gmail.com|La Cigogne|Herserange|RESTAURANT
FR|lefaubourg.restaurant@gmail.com|Le Faubourg|Hagondange|RESTAURANT
FR|restaurant.bourson@gmail.com|De la Ferme à l'Assiette|Rombas|RESTAURANT
FR|stephbeck@hotmail.fr|L'Entre-Soi|Rombas|RESTAURANT
FR|jeancharles.kremer57970@gmail.com|Le KW|Yutz|RESTAURANT
FR|amine.hmidy@gmail.com|LABREZ|Uckange|RESTAURANT
FR|anthony.foti11@icloud.com|Azzurra Mia|Florange|RESTAURANT
FR|street88@hotmail.fr|Royal Alzette|Audun-le-Tiche|RESTAURANT
FR|auxmillesaveurs1@gmail.com|Aux Mille Saveurs|Audun-le-Tiche|RESTAURANT
FR|lehappyrestaurant@gmail.com|Le Happy|Serémange-Erzange|RESTAURANT
FR|lhedonistemetz@gmail.com|L'Hédoniste|Metz|FINE_DINING
FR|contact@restaurant-yozora.com|Yozora|Metz|FINE_DINING
FR|leromarin.metz@gmail.com|Le Romarin|Metz|RESTAURANT
FR|olivierrasia@gmail.com|Brasserie Le 11|Metz|RESTAURANT
FR|contact@hotelcathedrale-metz.fr|Hôtel de la Cathédrale|Metz|HOTEL
FR|contact@bristol-metz.fr|Hôtel Bristol|Metz|HOTEL
FR|reception@hoteldutheatre-metz.com|Hôtel du Théâtre|Metz|HOTEL
FR|info@villacamoufle.com|Villa Camoufle|Metz|HOTEL
FR|contact@le-clos-des-chefs.fr|Le Clos des Chefs|Marly|FINE_DINING
FR|saslapietra@gmail.com|La Pietra|Marly|RESTAURANT
FR|info@grange-aux-ormes.com|La Grange aux Ormes|Marly|RESTAURANT
FR|restaurantcedre@gmail.com|Le Cèdre|Peltre|RESTAURANT
FR|rdp@orange.fr|Restaurant du Parc|Montigny-lès-Metz|RESTAURANT
`;
const rows = DATA.trim().split('\n').map((l) => l.split('|'));

// Weekdays only (cron Mon-Fri). Nov 12-13 + Nov 16-17, ~12/day = 48 slots, gentle alongside
// the follow-ups from waves 1-4 still going out through late November.
const bizDays = ['2026-11-12', '2026-11-13', '2026-11-16', '2026-11-17'];
const caps = [12, 12, 12, 12];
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
    venue, name: venue, city, country: 'France',
    email: key, segment: seg(s), language: 'fr', source: 'Cold campaign oct-2026 w5',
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
