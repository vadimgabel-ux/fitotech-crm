import type { OrderStatus } from '@prisma/client';
import { cn } from '@/lib/cn';

// Same pill shape as the invoice / lead badges. Each status carries a glyph as
// well as its label, so the five states stay apart on a greyscale print, in
// bright sunlight on a phone, and for anyone who can't separate the hues.
// Colours are -700/-800 text on a -50/-100 tint, which clears WCAG AA.
const STYLES: Record<OrderStatus, { cls: string; glyph: string; label: string }> = {
  PENDING: { cls: 'bg-amber-50 text-amber-800 border-amber-200', glyph: '◌', label: 'Pending' },
  PAID: { cls: 'bg-brand-50 text-brand-800 border-brand-200', glyph: '✓', label: 'Paid' },
  SHIPPED: { cls: 'bg-blue-50 text-blue-800 border-blue-200', glyph: '➔', label: 'Shipped' },
  CANCELLED: { cls: 'bg-neutral-100 text-neutral-700 border-neutral-300', glyph: '✕', label: 'Cancelled' },
  REFUNDED: { cls: 'bg-violet-50 text-violet-800 border-violet-200', glyph: '↩', label: 'Refunded' },
};

export function OrderStatusBadge({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  const s = STYLES[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold uppercase tracking-wide',
        s.cls,
        className,
      )}
    >
      <span aria-hidden="true">{s.glyph}</span>
      {s.label}
    </span>
  );
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  PAID: 'Paid',
  SHIPPED: 'Shipped',
  CANCELLED: 'Cancelled',
  REFUNDED: 'Refunded',
};
