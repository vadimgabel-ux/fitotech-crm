// Cold campaign — WAVE 3 (deepened Luxembourg: south + centre/north). Same "€0 to start"
// email. Dedupe by email. Autopilot. Scheduled Oct 31 + Nov 3-6 (CET +01:00), ~20/day. Counts only.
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
LU|info@beierhaascht.lu|Brasserie Béierhaascht|Bascharage|HOTEL
LU|mammamia.dudelange@yahoo.com|Mamma Mia|Dudelange|RESTAURANT
LU|info@gigilamoroso.lu|Gigi L'Amoroso|Dudelange|RESTAURANT
LU|loxalis.casinodudelange@pt.lu|Loxalis|Dudelange|FINE_DINING
LU|info@madaboutperu.lu|MAD About Peru|Dudelange|RESTAURANT
LU|info@lamericano-smokehouse.lu|L'Americano Smokehouse|Dudelange|RESTAURANT
LU|info@changman.lu|Chang Man|Dudelange|RESTAURANT
LU|info@traiteur-remacle.lu|Traiteur Remacle|Dudelange|CATERING
LU|contact@cottageluxembourg.com|Cottage Hotel-Restaurant|Dudelange|HOTEL
LU|chezflorentin@yahoo.com|Chez Florentin|Bettembourg|RESTAURANT
LU|contact@restolumea.lu|Lumea|Bettembourg|RESTAURANT
LU|info@casa30.lu|Casa 30|Kayl|RESTAURANT
LU|restaurant-pistache@outlook.com|Restaurant Pistache|Kayl|RESTAURANT
LU|sushiatelier@hotmail.com|Sushi Atelier|Kayl|RESTAURANT
LU|Xinyi.sarl@gmail.com|Golden Bambou|Schifflange|RESTAURANT
LU|cheztoni@pt.lu|Chez Toni|Schifflange|RESTAURANT
LU|info@gustonaturale.lu|Gusto Naturale|Schifflange|RESTAURANT
LU|info@lostinasia.lu|Lost in Asia|Schifflange|RESTAURANT
LU|order@smokedburger.lu|Smoked Burger & Co|Schifflange|CATERING
LU|hali-shenyang@hotmail.com|Restaurant Shenyang|Rumelange|RESTAURANT
LU|contact@schrainerei1535.lu|Brasserie Schräinerei|Differdange|RESTAURANT
LU|info@villa-hadir.lu|Villa Hadir|Differdange|RESTAURANT
LU|dessports07@gmail.com|Café des Sports Oberkorn|Differdange|RESTAURANT
LU|contact@happyhouse.lu|Happy House|Differdange|RESTAURANT
LU|threeland@pt.lu|Threeland Hotel|Pétange|HOTEL
LU|info@flora2.lu|Restaurant Flora II|Pétange|RESTAURANT
LU|info@asiagarden.lu|Asia Garden|Pétange|RESTAURANT
LU|cuilin@hotmail.fr|Restaurant Cui-Lin|Rodange|RESTAURANT
LU|info@restaurantpokhara.com|Restaurant Pokhara|Rodange|RESTAURANT
LU|contact@miazia.lu|Hotel Mia Zia|Belvaux|HOTEL
LU|info@kyo-belvaux.lu|Kyo|Belvaux|RESTAURANT
LU|info@langolodivino.lu|L'Angolo Divino|Soleuvre|RESTAURANT
LU|contact@stella-rosa.lu|Stella Rosa|Soleuvre|RESTAURANT
LU|jingsujiang@gmail.com|Le Colibri Bleu|Mondercange|RESTAURANT
LU|contact@naga-dining.lu|Naga|Mondercange|RESTAURANT
LU|info@hotel-standinn.lu|Hotel Stand'Inn|Foetz|HOTEL
LU|info@x-treme.lu|X-Treme|Foetz|RESTAURANT
LU|contact@bistronome.lu|Bistronome|Strassen|FINE_DINING
LU|info@bivius.lu|Bivius Hotel Restaurant|Strassen|HOTEL
LU|restaurant@atelierwindsor.lu|L'Atelier du Windsor|Bertrange|RESTAURANT
LU|info@elch.lu|Elch|Bertrange|RESTAURANT
LU|events@b13.lu|B13|Bertrange|RESTAURANT
LU|welcome@mamerchalet.lu|Mamer Plage|Mamer|RESTAURANT
LU|contact@toussaints.lu|Toussaint's|Mamer|RESTAURANT
LU|contact@ladresse.lu|Là dresse|Mamer|RESTAURANT
LU|info@iltartufo.lu|Il Tartufo|Capellen|RESTAURANT
LU|info@hesperpark.lu|Hesper Park|Hesperange|FINE_DINING
LU|info@ilmomento.lu|Il Momento|Hesperange|RESTAURANT
LU|info@beideruelzecht.lu|Brasserie Bei der Uelzecht|Hesperange|RESTAURANT
LU|isabel.bacano@yahoo.com|Chez Isabel Bacano|Hesperange|RESTAURANT
LU|latradizione@pt.lu|La Tradizione|Leudelange|RESTAURANT
LU|contact@seyfichef-steakhouse.com|Seyfi Chef Steakhouse|Leudelange|RESTAURANT
LU|info@guddekascht.lu|Gudde Kascht|Steinsel|RESTAURANT
LU|contact@restaurant-basecamp.lu|Base Camp|Lorentzweiler|RESTAURANT
LU|info@bistrolenster.lu|Bistro Lënster|Junglinster|RESTAURANT
LU|info@maisondesgourmets.lu|Maison des Gourmets|Junglinster|RESTAURANT
LU|osteria@groupeaura.lu|Osteria di Niederanven|Niederanven|RESTAURANT
LU|Wanghuahua99@gmail.com|Restaurant Bol d'Or|Sandweiler|RESTAURANT
LU|info@beimmechel.lu|Beim Méchel|Mersch|RESTAURANT
LU|lacelulamersch@gmail.com|La Celula|Mersch|RESTAURANT
LU|pizzeriapepperoni2022@gmail.com|Restaurant Pepperoni|Diekirch|RESTAURANT
LU|burg@burg.lu|Beim Burg|Diekirch|CATERING
LU|fredfrey@pt.lu|Hotel Herckmans|Ettelbruck|HOTEL
LU|elminkan@gmail.com|Bar&Bari|Ettelbruck|RESTAURANT
LU|info@hotelbv.com|Hotel Belle-Vue|Vianden|HOTEL
LU|hpetry@pt.lu|Hotel Petry|Vianden|HOTEL
LU|info@hotelheintz.lu|Hotel Heintz|Vianden|HOTEL
LU|info@hotelducommerce.lu|Hôtel-Restaurant du Commerce|Clervaux|HOTEL
LU|info@hotel-reiff.lu|Hôtel-Restaurant Reiff|Clervaux|HOTEL
LU|info@beimschlass.lu|Hotel Beim Schlass|Wiltz|HOTEL
LU|info@kaul.lu|Bistro Kaul|Wiltz|RESTAURANT
LU|info@cooperations.lu|Restaurant Eis Kichen|Wiltz|RESTAURANT
LU|edenlac@pt.lu|Eden au Lac|Echternach|HOTEL
LU|info@aaleechternoach.lu|Aal Eechternoach|Echternach|RESTAURANT
LU|info@lagrappedorechternach.com|La Grappe d'Or|Echternach|RESTAURANT
LU|info@muomina.lu|Restaurant Muomina|Mondorf-les-Bains|RESTAURANT
LU|cafealgarve@pt.lu|Auberge L'Algarve|Mondorf-les-Bains|RESTAURANT
LU|info@carpini.lu|Hôtel-Restaurant Carpini|Bascharage|HOTEL
LU|restaurantheginseng@gmail.com|The Ginseng|Bascharage|RESTAURANT
LU|pigeon@pt.lu|Le Pigeonnier|Bascharage|FINE_DINING
LU|samirsouilmi07@gmail.com|L'Angolo d'Oro|Hautcharage|RESTAURANT
LU|info@origini.lu|Origini|Clemency|RESTAURANT
LU|reception@brauhotel.lu|BrauHotel|Bascharage|HOTEL
LU|a.benedetti@gmx.com|Um Haeffchen|Bascharage|RESTAURANT
LU|info@scotts.lu|Scott's Pub Grund|Luxembourg|RESTAURANT
LU|info@roma.lu|Ristorante Roma|Luxembourg|RESTAURANT
LU|reservation@comealamaison.lu|Come à la Maison|Luxembourg|CATERING
LU|contact@bacchus.lu|Bacchus|Luxembourg|RESTAURANT
LU|contact@ilriccio.lu|Il Riccio|Luxembourg|RESTAURANT
LU|contact@lefingourmand.lu|Le Fin Gourmand|Luxembourg|RESTAURANT
LU|info@royalbengal.lu|Royal Bengal|Luxembourg|RESTAURANT
LU|info@giallo.lu|Giallo Caffè|Luxembourg|RESTAURANT
LU|restaurant.lamirabelle@gmail.com|La Mirabelle|Luxembourg|RESTAURANT
LU|bds@espaces-saveurs.lu|Le Bistro du Sommelier|Luxembourg|RESTAURANT
LU|lpb@espaces-saveurs.lu|Le Petit Bistro|Luxembourg|RESTAURANT
LU|reservation@thesevenhotel.lu|The Seven Hotel|Esch-sur-Alzette|HOTEL
LU|info@abadia.lu|Abadia|Esch-sur-Alzette|RESTAURANT
LU|info@chezluis.com|Chez Luis|Esch-sur-Alzette|RESTAURANT
LU|topaz@pt.lu|Hotel Topaz|Esch-sur-Alzette|HOTEL
LU|contact@tchiz.lu|Le T'Chiz|Esch-sur-Alzette|RESTAURANT
LU|info@rockhalcafe.lu|Rockhal Café|Esch-sur-Alzette|RESTAURANT
LU|events@mamaboys.lu|Urban Belval|Esch-sur-Alzette|RESTAURANT
LU|info@comoresto.lu|Cômo Restaurant|Esch-sur-Alzette|RESTAURANT
LU|club5@pt.lu|Club 5 am Park|Esch-sur-Alzette|RESTAURANT
LU|leydsfood@gmail.com|Ledy's Food|Esch-sur-Alzette|RESTAURANT
LU|info@sakuragrill.lu|Sakura Sushi & Grill|Esch-sur-Alzette|RESTAURANT
`;
const rows = DATA.trim().split('\n').map((l) => l.split('|'));

// Weekdays only (cron runs Mon-Fri). Nov 2-6 + Nov 9, ~18/day = 108 slots for 106 venues.
const bizDays = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-09'];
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
  const key = email.toLowerCase();
  if (seen.has(key)) { skippedDup++; continue; }
  seen.add(key);
  const existing = await prisma.lead.findFirst({ where: { email }, select: { id: true } });
  if (existing) { skippedExisting++; continue; }
  if (slotIdx >= slots.length) { outOfSlots++; continue; }
  const cold = slots[slotIdx++];
  const lead = await prisma.lead.create({ data: {
    venue, name: venue, city, country: 'Luxembourg',
    email, segment: seg(s), language: 'fr', source: 'Cold campaign oct-2026 w3',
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
