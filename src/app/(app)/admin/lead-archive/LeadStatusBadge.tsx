import type { LeadStatus } from '@prisma/client';
import { cn } from '@/lib/cn';

// The pipeline stage a lead was left at when the campaign ended. It is history
// now — the archive is the only screen that renders one, and nothing can
// change it. Live people answer the same question with a date
// (`Contact.contactedAt`) instead of a five-stage pipeline.

const CLASSES: Record<LeadStatus, string> = {
  NEW: 'bg-blue-50 text-blue-800',
  CONTACTED: 'bg-amber-50 text-amber-800',
  DEMO: 'bg-violet-50 text-violet-800',
  WON: 'bg-brand-50 text-brand-800',
  LOST: 'bg-neutral-100 text-neutral-700',
};

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span
      className={cn(
        'inline-flex px-2 py-0.5 rounded-full text-xs font-medium uppercase tracking-wide',
        CLASSES[status],
      )}
    >
      {status}
    </span>
  );
}
