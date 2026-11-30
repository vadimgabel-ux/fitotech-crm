import { cn } from '@/lib/cn';
import { STATE_LABEL, type InvoiceState } from '@/lib/invoice-status';

// One colour pair per state (ui-guidelines §3); the word is always in the badge.
const CLASSES: Record<InvoiceState, string> = {
  NOT_PAID: 'bg-gray-100 text-gray-700',
  PAID: 'bg-brand-50 text-brand-800',
  OVERDUE: 'bg-amber-50 text-amber-800',
  CANCELLED: 'bg-red-50 text-red-800',
};

export function StatusBadge({ status }: { status: InvoiceState }) {
  return (
    <span
      className={cn(
        'inline-flex px-2 py-0.5 rounded-full text-xs font-medium uppercase tracking-wide',
        CLASSES[status],
      )}
    >
      {STATE_LABEL[status]}
    </span>
  );
}
