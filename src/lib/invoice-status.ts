import { InvoiceStatus } from '@prisma/client';

export function effectiveStatus(inv: {
  status: InvoiceStatus;
  dueAt: Date | null;
}): InvoiceStatus {
  if (inv.status === InvoiceStatus.SENT && inv.dueAt && inv.dueAt < new Date()) {
    return InvoiceStatus.OVERDUE;
  }
  return inv.status;
}
