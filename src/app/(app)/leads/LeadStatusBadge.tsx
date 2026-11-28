import type { LeadStatus } from '@prisma/client';
import { cn } from '@/lib/cn';

const CLASSES: Record<LeadStatus, string> = {
  NEW: 'bg-blue-50 text-blue-700',
  CONTACTED: 'bg-amber-50 text-amber-800',
  DEMO: 'bg-violet-50 text-violet-700',
  WON: 'bg-brand-50 text-brand-800',
  LOST: 'bg-neutral-100 text-neutral-500',
};

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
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
