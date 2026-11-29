import { prisma } from '@/lib/prisma';
import type { Prisma } from '@prisma/client';
import { lineAmounts } from '@/lib/money';

export type LineInput = {
  productId: string | null;
  description: string;
  quantity: number;
  unit: string;
  unitPriceCents: number;
  vatRate: number; // e.g. 3 for 3%
  /** true = unitPriceCents is what the customer pays, VAT included. */
  priceIncludesVat?: boolean;
};

export type ComputedLine = LineInput & {
  subtotalCents: number;
  vatCents: number;
  totalCents: number;
};

export function computeLine(line: LineInput): ComputedLine {
  return {
    ...line,
    ...lineAmounts(
      line.quantity,
      line.unitPriceCents,
      line.vatRate,
      line.priceIncludesVat ?? false,
    ),
  };
}

export function computeTotals(lines: ComputedLine[]) {
  let subtotalCents = 0;
  let vatCents = 0;
  for (const l of lines) {
    subtotalCents += l.subtotalCents;
    vatCents += l.vatCents;
  }
  return {
    subtotalCents,
    vatCents,
    totalCents: subtotalCents + vatCents,
  };
}

/**
 * Atomically claim the next invoice number. Must be called inside the tx that
 * creates the Invoice row, so the counter and invoice are rolled back together
 * on any failure.
 */
export async function claimInvoiceNumber(tx: Prisma.TransactionClient) {
  const settings = await tx.companySettings.update({
    where: { id: 1 },
    data: { invoiceNextSequence: { increment: 1 } },
    select: { invoiceNextSequence: true, invoicePrefix: true, defaultPaymentDays: true },
  });
  const sequence = settings.invoiceNextSequence - 1;
  return {
    number: `${settings.invoicePrefix}${sequence}`,
    sequence,
    defaultPaymentDays: settings.defaultPaymentDays,
  };
}

export async function loadCompanySettings() {
  const s = await prisma.companySettings.findUnique({ where: { id: 1 } });
  if (!s) throw new Error('Company settings not found — run the seed.');
  return s;
}
