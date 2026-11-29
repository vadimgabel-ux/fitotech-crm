export const centsToEur = (cents: number) =>
  (cents / 100).toLocaleString('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  });

export const gramsToKg = (grams: number) =>
  (grams / 1000).toLocaleString('en-IE', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }) + ' kg';

export const kgToGrams = (kg: number) => Math.round(kg * 1000);

// ─────────────────────────────────────────────────────────────────────────
// Line arithmetic for invoices. Pure, no database, no React — so the server
// action, the invoice builder in the browser and the PDF all compute a line
// the same way. Before this file the formula lived in three places and the
// builder's copy had drifted into two copies of its own.
//
// Prices come in two flavours and both are legitimate:
//
//   exclusive — the figure is net, VAT is added on top. How you quote to a
//               business that reclaims it.
//   inclusive — the figure is what the customer pays. How you price a
//               cartridge at €3.82 on the webshop.
//
// The difference is not cosmetic. Ten cartridges at €3.82 inclusive must
// total exactly €38.20, and they do not if you store a net price and add VAT
// back: 382 / 1.03 = 370.87 → 371, and 10 × 371 × 1.03 = 3821. One cent off,
// every time, and the invoice no longer matches the shop. So an inclusive
// line is computed from the gross downwards: the total is quantity × price,
// and the VAT is carved out of it.
// ─────────────────────────────────────────────────────────────────────────

export type LineAmounts = {
  subtotalCents: number; // net
  vatCents: number;
  totalCents: number; // gross
};

/**
 * @param quantity        pieces
 * @param unitPriceCents  net or gross per piece, per `priceIncludesVat`
 * @param vatRate         percent, e.g. 3 or 17
 */
export function lineAmounts(
  quantity: number,
  unitPriceCents: number,
  vatRate: number,
  priceIncludesVat = false,
): LineAmounts {
  if (priceIncludesVat) {
    const totalCents = Math.round(quantity * unitPriceCents);
    // Round the net half-up, then take VAT as the remainder, so the three
    // figures always add up and the total is exactly what was quoted.
    const subtotalCents = Math.round(totalCents / (1 + vatRate / 100));
    return { subtotalCents, vatCents: totalCents - subtotalCents, totalCents };
  }
  const subtotalCents = Math.round(quantity * unitPriceCents);
  const vatCents = Math.round((subtotalCents * vatRate) / 100);
  return { subtotalCents, vatCents, totalCents: subtotalCents + vatCents };
}

/** The other face of a price, for showing both while someone types one. */
export function convertPriceCents(
  priceCents: number,
  vatRate: number,
  from: 'net' | 'gross',
): number {
  return from === 'net'
    ? Math.round(priceCents * (1 + vatRate / 100))
    : Math.round(priceCents / (1 + vatRate / 100));
}
