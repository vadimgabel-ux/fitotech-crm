// Cold campaign Oct 2026 — new offer (€0 to start). Seeds NET-NEW venues (LU + FR) as
// autopilot leads with COLD_1 + FOLLOWUP_2/3, staggered ~25/day ramping to 40/day, spread
// across the working day. Dedupes by email against existing leads (never re-contacts the same
// address). Germany intentionally excluded (handled via LinkedIn/visits). Prints counts only.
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

// cc|email|venue|city|segment  (pipe-delimited to avoid quote-escaping)
const DATA = `
LU|h5555@sofitel.com|Sofitel Luxembourg Le Grand Ducal|Luxembourg City|HOTEL
LU|reservation-lux@leroyal.com|Le Royal Hotels & Resorts Luxembourg|Luxembourg City|HOTEL
LU|h5556@accor.com|Novotel Luxembourg Centre|Luxembourg City|HOTEL
LU|h1930@accor.com|Novotel Luxembourg Kirchberg|Kirchberg|HOTEL
LU|melia.luxembourg@melia.com|Melia Luxembourg|Kirchberg|HOTEL
LU|nhluxembourg@nh-hotels.com|NH Luxembourg|Kirchberg|HOTEL
LU|info.luxembourg@parkinn.com|Park Inn by Radisson Luxembourg City|Luxembourg City|HOTEL
LU|info@hotel-leplacedarmes.com|Hotel Le Place d'Armes|Luxembourg City|HOTEL
LU|contact@hotelcravat.lu|Grand Hotel Cravat|Luxembourg City|HOTEL
LU|simhotel@pt.lu|Hotel Simoncini|Luxembourg City|HOTEL
LU|info@hotelfrancais.lu|Hotel Français|Luxembourg City|HOTEL
LU|reception.bellevue@goereshotels.com|Hotel Parc Belle-Vue|Luxembourg City|HOTEL
LU|reception.beauxarts@goereshotels.com|Hotel Parc Beaux-Arts|Luxembourg City|HOTEL
LU|mail@christophe-colomb.lu|Hotel Christophe Colomb|Luxembourg City|HOTEL
LU|luxembourg@mamashelter.com|Mama Shelter Luxembourg|Kirchberg|HOTEL
LU|clairefo@pt.lu|Restaurant Clairefontaine|Luxembourg City|FINE_DINING
LU|mls@mls.lu|Ma Langue Sourit|Moutfort|FINE_DINING
LU|cristallerie@hotel-leplacedarmes.com|La Cristallerie|Luxembourg City|FINE_DINING
LU|info@le-sud.lu|Le Sud|Luxembourg City|FINE_DINING
LU|reservation@jardinsdanais.lu|Les Jardins d'Anais|Luxembourg City|FINE_DINING
LU|roberto.fani@ristorantefani.lu|Ristorante Fani|Roeser|FINE_DINING
LU|kamakura@pt.lu|Kamakura|Luxembourg City|RESTAURANT
LU|info@umplateau.lu|Um Plateau|Luxembourg City|RESTAURANT
LU|hello@schumanrestaurant.lu|Schuman Restaurant|Luxembourg City|RESTAURANT
LU|apotecaclub@gmail.com|Apoteca|Luxembourg City|RESTAURANT
LU|bg@pt.lu|Brasserie Guillaume|Luxembourg City|RESTAURANT
LU|beefbarsmets@beefbarsmets.com|Beefbar Smets|Strassen|RESTAURANT
LU|info@bigbeercompany.lu|Big Beer Company|Luxembourg City|RESTAURANT
LU|info@beet.lu|Beet|Luxembourg City|RESTAURANT
LU|contact@chiche.lu|Chiche!|Luxembourg City|RESTAURANT
LU|info@melusina.lu|Melusina|Luxembourg City|RESTAURANT
LU|info@brasseriedesjardins.lu|Brasserie des Jardins|Luxembourg City|RESTAURANT
LU|info@gudd.lu|A Guddesch|Beringen|RESTAURANT
LU|hello@steffen.lu|Steffen Traiteur|Steinfort|CATERING
LU|catering@kaempff-kohler.lu|Kaempff-Kohler Catering|Niederanven|CATERING
LU|commandes@namur.lu|Patisserie Namur|Luxembourg City|CATERING
LU|info@oberweis.lu|Oberweis|Luxembourg City|CATERING
LU|commande@cocottes.lu|Cocottes|Luxembourg City|CATERING
LU|info@k116.lu|Brasserie K116|Esch-sur-Alzette|RESTAURANT
LU|info@casino2000.lu|Casino 2000|Mondorf-les-Bains|HOTEL
LU|info@louis-linster.lu|Restaurant Louis Linster|Frisange|FINE_DINING
LU|info@esplanade.lu|Hotel-Restaurant de l'Esplanade|Remich|HOTEL
LU|info@parcleh.lu|Restaurant Parc Le'h|Dudelange|RESTAURANT
LU|contact@hotel-restaurant-lacharbonnade.lu|La Charbonnade|Dudelange|HOTEL
LU|hacacia@pt.lu|Hotel Acacia|Esch-sur-Alzette|HOTEL
LU|hello@excellence-group.lu|Hotel Koener|Clervaux|HOTEL
LU|info@hotelvictorhugo.lu|Hotel-Restaurant Victor Hugo|Vianden|HOTEL
LU|info@hotel-belair.lu|Hotel Bel-Air Trail & Wellness|Echternach|WELLNESS
LU|cigalon@pt.lu|Hotel-Restaurant Le Cigalon|Mullerthal|FINE_DINING
LU|hdimmer@pt.lu|Hotel-Restaurant Dimmer|Wallendorf-Pont|RESTAURANT
LU|domaine@gaichel.lu|Domaine de la Gaichel|Eischen-Gaichel|FINE_DINING
LU|info@auxtanneriesdewiltz.com|Aux Tanneries de Wiltz|Wiltz|HOTEL
LU|info@hotelmeyer.lu|Hotel Meyer|Beaufort|WELLNESS
LU|info@parc-hotel.lu|Parc Hotel Alvisse|Dommeldange|WELLNESS
LU|info@cocoonhotels.eu|Cocoon Hotels|Bourscheid-Plage|HOTEL
LU|info@hotel-de-la-sure.lu|Hotel de la Sure (Rock Spa)|Esch-sur-Sure|WELLNESS
LU|dahm@pt.lu|Hotel-Restaurant Dahm|Erpeldange-sur-Sure|HOTEL
FR|contact@hotelcathedrale-metz.fr|Hôtel de la Cathédrale|Metz|HOTEL
FR|contact@maisonhelermetz.com|Maison Heler Metz|Metz|HOTEL
FR|contact@hotel-lestuileries.com|Hôtel Les Tuileries|Fey|HOTEL
FR|info@grange-aux-ormes.com|La Grange aux Ormes|Marly|CATERING
FR|contact@lejardindebellevue.com|Le Jardin de Bellevue|Metz|FINE_DINING
FR|contact@restaurant-bistrotdeg.com|Bistrot de G|Metz|RESTAURANT
FR|leromarin.metz@gmail.com|Le Romarin|Metz|RESTAURANT
FR|contact@chezmauricette.com|Chez Mauricette|Metz|RETAIL
FR|lacitadelle@lacitadelle-metz.com|Hôtel La Citadelle MGallery|Metz|HOTEL
FR|contact@mozerestaurant.fr|Moze Restaurant|Metz|RESTAURANT
FR|contact@chateaudevaux.com|Château de Vaux|Vaux|FINE_DINING
FR|bistronomemetz@gmail.com|Le Bistronome|Metz|RESTAURANT
FR|contact@domainedelaklauss.com|Domaine de la Klauss|Montenach|HOTEL
FR|contact@alexisbaudin.fr|Alexis Baudin|Malling|FINE_DINING
FR|info@quaidessaveurs.com|Quai des Saveurs|Hagondange|FINE_DINING
FR|contact@aux-trois-capitaines.com|Aux 3 Capitaines|Malroy|RESTAURANT
FR|bwthionville@gmail.com|Le B-W Black-White|Thionville|RESTAURANT
FR|arseneetclara@gmail.com|Arsène & Clara|Thionville|RESTAURANT
FR|contact@les-pissenlits.com|Les Pissenlits|Nancy|FINE_DINING
FR|contact@hoteldeguise.com|Hôtel de Guise|Nancy|HOTEL
FR|contact@lamaisondansleparc.com|La Maison dans le Parc|Nancy|FINE_DINING
FR|contact@excelsior-nancy.fr|Brasserie Excelsior|Nancy|RESTAURANT
FR|contact@laprimatiale.fr|La Primatiale|Nancy|RESTAURANT
FR|contact@maisondemyon.com|Maison de Myon|Nancy|HOTEL
FR|lerestaurantvfour@gmail.com|Le V'Four|Nancy|FINE_DINING
FR|lesplatsdegaia@gmail.com|Les Plats de Gaïa|Nancy|CATERING
FR|adomenil@relaischateaux.com|Château d'Adoménil|Rehainviller|HOTEL
FR|contact@buerehiesel.fr|Buerehiesel|Strasbourg|FINE_DINING
FR|contact@au-crocodile.com|Au Crocodile|Strasbourg|FINE_DINING
FR|info@maison-kammerzell.com|Maison Kammerzell|Strasbourg|RESTAURANT
FR|info@letirebouchon.fr|Le Tire-Bouchon|Strasbourg|RESTAURANT
FR|accueil@regent-petite-france.com|Régent Petite France|Strasbourg|HOTEL
FR|info@regent-contades.com|Hôtel Régent Contades|Strasbourg|HOTEL
FR|info@cour-corbeau.com|Hôtel Cour du Corbeau|Strasbourg|HOTEL
FR|info@les-haras-hotel.com|Hôtel Les Haras|Strasbourg|HOTEL
FR|info@maison-rouge.com|Hôtel Maison Rouge|Strasbourg|HOTEL
FR|info@hotel-hannong.com|Hôtel Hannong|Strasbourg|HOTEL
FR|contact@grandhotel-gerardmer.com|Grand Hôtel & Spa Gérardmer|Gérardmer|HOTEL
FR|contact@bas-rupts.com|Hostellerie des Bas-Rupts|Gérardmer|HOTEL
FR|lesducsdelorraine@orange.fr|Les Ducs de Lorraine|Épinal|FINE_DINING
FR|contact@presthotel.fr|Presthôtel|Épinal|HOTEL
FR|hotelbas@hotmail.fr|Hôtel de la Basilique|Épinal|HOTEL
FR|hautjardin@gmail.com|Domaine du Haut Jardin|Rehaupal|WELLNESS
FR|aubergedeliezey88@gmail.com|Auberge de Liézey|Liézey|RESTAURANT
FR|reservation@les-violettes.com|Les Violettes Hôtel & Spa|Jungholtz|WELLNESS
FR|accueil@chateaudesmonthairons.fr|Château des Monthairons|Les Monthairons|FINE_DINING
FR|reception@lesjardinsdumess.fr|Les Jardins du Mess|Verdun|HOTEL
FR|contact@aubergedelill.com|Auberge de l'Ill|Illhaeusern|FINE_DINING
FR|contact@hoteldesberges.com|Hôtel des Berges & Spa|Illhaeusern|HOTEL
FR|reservation@villarenelalique.com|Villa René Lalique|Wingen-sur-Moder|FINE_DINING
FR|info@lechambard.fr|Le Chambard|Kaysersberg|HOTEL
FR|info@cheneaudiere.com|La Cheneaudière|Colroy-la-Roche|WELLNESS
FR|contact@arnsbourg.com|L'Arnsbourg|Baerenthal|FINE_DINING
FR|info@lafourchettedesducs.com|La Fourchette des Ducs|Obernai|FINE_DINING
FR|restaurant@julienbinz.com|Restaurant Julien Binz|Ammerschwihr|FINE_DINING
FR|info@leschateaux.fr|Hostellerie des Châteaux & Spa|Ottrott|HOTEL
FR|contact@leclosdesdelices.com|Le Clos des Délices|Ottrott|WELLNESS
FR|infos@assiettechampenoise.com|L'Assiette Champenoise|Tinqueux|FINE_DINING
FR|reservation@royalchampagne.com|Royal Champagne Hôtel & Spa|Champillon|HOTEL
`;
const rows = DATA.trim().split('\n').map((l) => l.split('|'));

// Pacing: working days, ramping 25 -> 40, each day spread 09:00..16:00 local.
const bizDays = ['2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24', '2026-10-27', '2026-10-28', '2026-10-29'];
const caps = [25, 25, 25, 40, 40, 40, 40];
const slots = [];
for (let d = 0; d < bizDays.length; d++) {
  const n = caps[d];
  for (let k = 0; k < n; k++) {
    const mins = 540 + (n > 1 ? Math.round((k * 420) / (n - 1)) : 0); // 09:00..16:00
    const hh = String(Math.floor(mins / 60)).padStart(2, '0');
    const mm = String(mins % 60).padStart(2, '0');
    const off = bizDays[d] <= '2026-10-25' ? '+02:00' : '+01:00'; // DST ends 2026-10-26
    slots.push(new Date(`${bizDays[d]}T${hh}:${mm}:00${off}`));
  }
}

let created = 0, skippedExisting = 0, skippedDup = 0, slotIdx = 0, outOfSlots = 0;
const seen = new Set();
for (const [cc, email, venue, city, s] of rows) {
  if (seen.has(email)) { skippedDup++; continue; }
  seen.add(email);
  const existing = await prisma.lead.findFirst({ where: { email }, select: { id: true } });
  if (existing) { skippedExisting++; continue; }
  if (slotIdx >= slots.length) { outOfSlots++; continue; }
  const cold = slots[slotIdx++];
  const lead = await prisma.lead.create({ data: {
    venue, name: venue, city, country: cc === 'LU' ? 'Luxembourg' : 'France',
    email, segment: seg(s), language: 'fr', source: 'Cold campaign oct-2026',
    status: 'NEW', autopilot: true,
  } });
  await prisma.leadTouch.createMany({ data: [
    { leadId: lead.id, kind: 'COLD_1', channel: 'email', subject: SUBJ, body: COLD, scheduledFor: cold },
    { leadId: lead.id, kind: 'FOLLOWUP_2', channel: 'email', subject: RE, body: FU2, scheduledFor: new Date(cold.getTime() + 7 * DAY) },
    { leadId: lead.id, kind: 'FOLLOWUP_3', channel: 'email', subject: RE, body: FU3, scheduledFor: new Date(cold.getTime() + 14 * DAY) },
  ] });
  created++;
}
console.log(JSON.stringify({
  totalRows: rows.length, created, skippedExisting, skippedDup, outOfSlots,
  firstSend: slots[0].toISOString(), lastSend: created ? slots[created - 1].toISOString() : null,
}, null, 2));
await prisma.$disconnect();
