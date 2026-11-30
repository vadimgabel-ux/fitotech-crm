import type { Prisma } from '@prisma/client';

// An invoice is paid or it is not. Nothing here is stored: the state is read
// off three facts about the row.
//
//   cancelledAt set            → Cancelled
//   paidAt set                 → Paid
//   neither, and past dueAt    → Overdue   (a display state, never stored)
//   neither                    → Not paid
//
// Whether the invoice was e-mailed (`sentAt`) is deliberately not an input.

export type InvoiceState = 'PAID' | 'NOT_PAID' | 'OVERDUE' | 'CANCELLED';

export const STATE_LABEL: Record<InvoiceState, string> = {
  PAID: 'Paid',
  NOT_PAID: 'Not paid',
  OVERDUE: 'Overdue',
  CANCELLED: 'Cancelled',
};

export function invoiceState(
  inv: { paidAt: Date | null; cancelledAt: Date | null; dueAt: Date | null },
  now: Date = new Date(),
): InvoiceState {
  if (inv.cancelledAt) return 'CANCELLED';
  if (inv.paidAt) return 'PAID';
  if (inv.dueAt && inv.dueAt < now) return 'OVERDUE';
  return 'NOT_PAID';
}

// The same four states as database filters, so the list, the Today page and
// the client panel cannot drift from `invoiceState`.
export const PAID_WHERE: Prisma.InvoiceWhereInput = { paidAt: { not: null }, cancelledAt: null };
export const UNPAID_WHERE: Prisma.InvoiceWhereInput = { paidAt: null, cancelledAt: null };
export const CANCELLED_WHERE: Prisma.InvoiceWhereInput = { cancelledAt: { not: null } };
export const overdueWhere = (now: Date = new Date()): Prisma.InvoiceWhereInput => ({
  paidAt: null,
  cancelledAt: null,
  dueAt: { lt: now },
});
