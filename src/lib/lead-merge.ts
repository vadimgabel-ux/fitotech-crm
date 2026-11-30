// ─────────────────────────────────────────────────────────────────────────────
// Turning a lead into a person.
//
// "Leads and contacts are the same thing: new relationships we are working
// that have not become clients yet. Leads mostly arrive from the website,
// contacts from business cards."
//
// So there is one person row, `Contact`, and `Contact.kind` says what that
// person is to us. This module is the ONE definition of how the old `Lead`
// shape becomes that row, and it has exactly two callers:
//
//   • prisma/merge-leads-into-contacts.ts   — the one-off move of the 15 live
//     leads out of `Lead`;
//   • src/app/api/external/leads/route.ts   — the website, which posts a
//     lead-shaped body on every order/demo form and must land in the same
//     place with the same rules.
//
// Two rules decide everything here:
//
//   1. **Nothing is invented.** A lead segment becomes a contact role only
//      where a role with that meaning already exists. HOTEL, WELLNESS and
//      INSTITUTIONAL have no role, so they are written into the note as a
//      sentence rather than minted as roles nobody chose. Same for the four
//      campaign fields with no column (LinkedIn, Instagram, ambassador,
//      pipeline stage): a line of note, not a new column.
//   2. **Never overwrite.** Merging into somebody who is already here fills
//      blank fields and leaves filled ones alone — the rule
//      src/lib/order-client.ts already uses for clients, for the same reason:
//      what is on the row was put there by a person looking at the person.
// ─────────────────────────────────────────────────────────────────────────────

import { normaliseVocab, VOCAB_MAX } from './contact-fields';

/** What a person is to us. `role` stays what they do. */
export const CONTACT_KINDS = ['lead', 'supplier'] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];

export const isContactKind = (v: unknown): v is ContactKind =>
  typeof v === 'string' && (CONTACT_KINDS as readonly string[]).includes(v);

export const contactKindLabel = (kind: string) => (kind === 'supplier' ? 'Supplier' : 'Lead');

/**
 * What a supplier's `role` is offered as: what they supply. The two keys the
 * card scanner has always written (`seeds`, `parts`) plus `other`, and anybody
 * can type a new one in the list the way they can for a lead's role.
 */
export const SUPPLIER_ROLES = ['seeds', 'parts', 'other'] as const;

/**
 * Lead segment → contact role, for the segments where a role of that meaning
 * already exists in the contact vocabulary (src/lib/office.ts).
 *
 * The other four do NOT map:
 *   HOTEL, WELLNESS, INSTITUTIONAL — a venue type, not a job. Minting
 *     `role = hotel` would put a kind of building in the column that says
 *     what a person does.
 *   OTHER — the enum's default, which means "nobody said". It carries no
 *     information, so it becomes neither a role nor a note.
 */
export const SEGMENT_ROLE: Record<string, string | null> = {
  HOTEL: null,
  FINE_DINING: 'restaurant',
  WELLNESS: null,
  INSTITUTIONAL: null,
  RETAIL: 'distributor',
  OTHER: null,
};

/** The segments whose value is real but has no role — these go into the note. */
export const SEGMENT_NOTED = ['HOTEL', 'WELLNESS', 'INSTITUTIONAL'] as const;

const SEGMENT_LABEL: Record<string, string> = {
  HOTEL: 'Hotel',
  FINE_DINING: 'Fine dining',
  WELLNESS: 'Wellness',
  INSTITUTIONAL: 'Institutional',
  RETAIL: 'Retail',
  OTHER: 'Other',
};

export const segmentLabel = (s: string) => SEGMENT_LABEL[s] ?? s;

const STATUS_LABEL: Record<string, string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  DEMO: 'Demo',
  WON: 'Won',
  LOST: 'Lost',
};

/**
 * A lead's `source` as a contact source key. Contact sources are a free
 * vocabulary (`card`, `scan`, `manual`, and whatever anybody typed), stored
 * lower-case; a lead's source is a sentence off the website ("Website order
 * modal"). Anything longer than a key can be is kept in the note instead.
 */
export function sourceKeyFromLead(source: string | null | undefined): {
  key: string | null;
  tooLong: boolean;
} {
  const key = normaliseVocab(source);
  if (!key) return { key: null, tooLong: false };
  if (key.length > VOCAB_MAX) return { key: 'website', tooLong: true };
  return { key, tooLong: false };
}

export type LeadLike = {
  name: string;
  email: string | null;
  phone: string | null;
  venue: string | null;
  segment: string;
  city: string | null;
  country: string | null;
  language: string;
  source: string | null;
  product: string | null;
  status?: string;
  notes: string | null;
  linkedinUrl?: string | null;
  instagramHandle?: string | null;
  isAmbassador?: boolean;
};

/**
 * Everything a lead knows that a contact has no column for, as note lines.
 * The lead's own notes come first and verbatim — they are somebody's sentences
 * about a person and nothing here rewrites them.
 */
export function leadNoteLines(lead: LeadLike): string[] {
  const lines: string[] = [];
  if (lead.notes && lead.notes.trim()) lines.push(lead.notes.trim());
  if (lead.product && lead.product.trim()) lines.push(`Asked about: ${lead.product.trim()}`);
  if ((SEGMENT_NOTED as readonly string[]).includes(lead.segment)) {
    lines.push(`Segment: ${segmentLabel(lead.segment)}`);
  }
  if (lead.status && !['NEW', 'CONTACTED'].includes(lead.status)) {
    lines.push(`Lead stage when merged: ${STATUS_LABEL[lead.status] ?? lead.status}`);
  }
  if (lead.isAmbassador) lines.push('Chef ambassador candidate (bespoke pitch).');
  if (lead.linkedinUrl && lead.linkedinUrl.trim()) lines.push(`LinkedIn: ${lead.linkedinUrl.trim()}`);
  if (lead.instagramHandle && lead.instagramHandle.trim()) {
    lines.push(`Instagram: ${lead.instagramHandle.trim()}`);
  }
  const src = sourceKeyFromLead(lead.source);
  if (src.tooLong && lead.source) lines.push(`Source: ${lead.source.trim()}`);
  return lines;
}

export const joinNote = (lines: (string | null | undefined)[]) => {
  const kept = lines.map((l) => (l ?? '').trim()).filter(Boolean);
  return kept.length ? kept.join('\n') : null;
};

/** The e-mail as it is stored on a contact: trimmed, lower-case, blank is none. */
export const normaliseEmail = (raw: string | null | undefined): string | null => {
  const s = (raw ?? '').trim().toLowerCase();
  return s.length ? s : null;
};

/** The whole contact a lead becomes, when there is nobody here yet. */
export function contactFromLead(lead: LeadLike): {
  name: string;
  kind: ContactKind;
  company: string | null;
  email: string | null;
  phone: string | null;
  role: string | null;
  note: string | null;
  lang: string;
  city: string | null;
  country: string | null;
  source: string | null;
  contactedAt: Date | null;
} {
  return {
    name: lead.name.trim(),
    kind: 'lead',
    company: lead.venue?.trim() || null,
    email: normaliseEmail(lead.email),
    phone: lead.phone?.trim() || null,
    role: SEGMENT_ROLE[lead.segment] ?? null,
    note: joinNote(leadNoteLines(lead)),
    lang: (lead.language || 'en').slice(0, 2).toLowerCase(),
    city: lead.city?.trim() || null,
    country: lead.country?.trim() || null,
    source: sourceKeyFromLead(lead.source).key,
    contactedAt: null,
  };
}

const blank = (v: unknown): boolean =>
  v === null || v === undefined || (typeof v === 'string' && v.trim().length === 0);

export type ContactScalars = {
  company: string | null;
  email: string | null;
  phone: string | null;
  role: string | null;
  city: string | null;
  country: string | null;
  source: string | null;
  contactedAt: Date | null;
  convertedToClientId: string | null;
};

/**
 * What to write onto a contact who is already here, given what a lead knows.
 *
 * Only blanks are filled, and `note` is appended to rather than replaced: a
 * contact's note is what somebody wrote about them at a stand, and a lead's is
 * what the website recorded. Both are evidence; neither replaces the other.
 */
export function fillBlanksFromLead(
  existing: Partial<ContactScalars> & { note?: string | null; lang?: string | null },
  lead: LeadLike,
  extra: { convertedToClientId?: string | null; contactedAt?: Date | null } = {},
): { data: Record<string, unknown>; filled: string[] } {
  const incoming = contactFromLead(lead);
  const data: Record<string, unknown> = {};
  const filled: string[] = [];

  const fill = <K extends keyof ContactScalars>(key: K, value: ContactScalars[K]) => {
    if (blank(value)) return;
    if (!blank(existing[key as keyof typeof existing])) return;
    data[key as string] = value;
    filled.push(key as string);
  };

  fill('company', incoming.company);
  fill('email', incoming.email);
  fill('phone', incoming.phone);
  fill('role', incoming.role);
  fill('city', incoming.city);
  fill('country', incoming.country);
  fill('source', incoming.source);
  if (extra.contactedAt) fill('contactedAt', extra.contactedAt);
  if (extra.convertedToClientId) fill('convertedToClientId', extra.convertedToClientId);

  // The note is the one field that grows instead of being filled: a line
  // already present is not added twice, so a second run adds nothing.
  const have = (existing.note ?? '').split('\n').map((l) => l.trim());
  const add = leadNoteLines(lead).filter((l) => !have.includes(l.trim()));
  if (add.length) {
    data.note = joinNote([existing.note ?? '', ...add]);
    filled.push('note');
  }

  return { data, filled };
}
