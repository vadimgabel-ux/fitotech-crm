import type { InvoiceStatus } from '@prisma/client';
import { cn } from '@/lib/cn';

const CLASSES: Record<InvoiceStatus, string> = {
  DRAFT: 'bg-neutral-100 text-neutral-700',
  SENT: 'bg-blue-50 text-blue-700',
  PAID: 'bg-brand-50 text-brand-800',
  OVERDUE: 'bg-amber-50 text-amber-800',
  CANCELLED: 'bg-red-50 text-red-700',
};

export function StatusBadge({ status }: { status: InvoiceStatus }) {
  return (
    <span
      className={cn(
        'inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium uppercase tracking-wide',
        CLASSES[status],
      )}
    >
      {status}
    </span>
  );
}
