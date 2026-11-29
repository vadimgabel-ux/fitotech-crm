import type { Prisma } from '@prisma/client';
import type { LeadStatus } from '@prisma/client';

// ─────────────────────────────────────────────────────────────────────
// The lead list's filters, and the one `where` every screen builds from them.
//
// This lives apart from `actions.ts` (which is 'use server' and may only
// export async functions) and apart from the page, because the page renders the
// chips and the bulk action re-derives the same rows from the same key. A
// filter that meant one thing in the list and another in "archive these 112"
// would archive the wrong leads.
//
// The rule that matters: *every* filter except Archived excludes archived
// leads. There is no view of this list, and no count on it, in which a lead
// that has been set aside quietly reappears.
// ─────────────────────────────────────────────────────────────────────

export type LeadFilterKey =
  | 'ALL'
  | LeadStatus
  | 'AMBASSADOR'
  | 'ARCHIVED';

export const LEAD_FILTERS: { key: LeadFilterKey; label: string; href: string }[] = [
  { key: 'ALL', label: 'All', href: '/leads' },
  { key: 'NEW', label: 'New', href: '/leads?status=NEW' },
  { key: 'CONTACTED', label: 'Contacted', href: '/leads?status=CONTACTED' },
  { key: 'DEMO', label: 'Demo', href: '/leads?status=DEMO' },
  { key: 'WON', label: 'Won', href: '/leads?status=WON' },
  { key: 'LOST', label: 'Lost', href: '/leads?status=LOST' },
  { key: 'AMBASSADOR', label: 'Ambassadors', href: '/leads?status=AMBASSADOR' },
  // Last, and the only one that shows archived leads — on their own.
  { key: 'ARCHIVED', label: 'Archived', href: '/leads?status=ARCHIVED' },
];

const KEYS = LEAD_FILTERS.map((f) => f.key);

/** The filter a `?status=` value names, or All when it names nothing. */
export function leadFilterKey(raw: string | undefined): LeadFilterKey {
  const key = (raw ?? 'ALL').trim().toUpperCase();
  return (KEYS as string[]).includes(key) ? (key as LeadFilterKey) : 'ALL';
}

export function leadFilterLabel(key: LeadFilterKey): string {
  return LEAD_FILTERS.find((f) => f.key === key)?.label ?? key;
}

/** The rows a filter shows. Archived leads are in exactly one of these. */
export function leadListWhere(key: LeadFilterKey): Prisma.LeadWhereInput {
  if (key === 'ARCHIVED') return { archivedAt: { not: null } };
  if (key === 'AMBASSADOR') return { isAmbassador: true, archivedAt: null };
  if (key === 'ALL') return { archivedAt: null };
  return { status: key, archivedAt: null };
}
