// Display vocabulary for the office portal (tasks, contacts, documents).
// Database values are mapped to English words in exactly one place, per
// ui-guidelines §10 — the user never reads `migrated-event` or `scan` on screen.

// ── Where a contact came from ────────────────────────────────────────
//
// The hub's three values, read off the data rather than off their names:
//   "card"   — filled in the form on our digital business-card page. All 36 of
//              these carry the visitor's IP and the form's own consent line.
//   "scan"   — a paper card handed over at a stand and photographed. These
//              carry a photo and no IP.
//   "manual" — typed in by somebody at Fitotech afterwards.

const CONTACT_SOURCE: Record<string, { short: string; long: string }> = {
  card: { short: 'Form', long: 'Filled in the form on our card page' },
  scan: { short: 'Scanned card', long: 'Paper business card, photographed' },
  manual: { short: 'By hand', long: 'Typed in by hand' },
};

export const contactSourceShort = (source: string | null | undefined) =>
  (source && CONTACT_SOURCE[source]?.short) || source || 'Unknown';

export const contactSourceLong = (source: string | null | undefined) =>
  (source && CONTACT_SOURCE[source]?.long) || (source ? `Source: ${source}` : 'Source unknown');

const CONTACT_ROLE_LABEL: Record<string, string> = {
  grower: 'Grower',
  chef: 'Chef',
  restaurant: 'Restaurant',
  distributor: 'Distributor',
  // The two the card scanner can set that the hub's own form never offered: a
  // supplier of what we grow with, and a supplier of what we build modules
  // from. They are listed here and in CONTACT_ROLES so that opening a scanned
  // contact in the edit form does not silently clear its role.
  seeds: 'Seeds and inputs',
  parts: 'Parts and components',
  other: 'Other',
};

export const contactRoleLabel = (role: string | null | undefined) =>
  (role && CONTACT_ROLE_LABEL[role]) || role || null;

/** The roles offered in the contact form — the hub's, plus the scanner's two. */
export const CONTACT_ROLES = [
  'chef',
  'restaurant',
  'distributor',
  'grower',
  'seeds',
  'parts',
  'other',
] as const;

// ── Consent ──────────────────────────────────────────────────────────
//
// `Contact.notice` is a sentence a human wrote at the moment the contact was
// collected, and it is the authority on whether this person may be e-mailed:
//
//   "визитка на бумаге, согласия на письмо нет"   (paper card, no consent)
//   "paper business card, no email consent"
//   "entered by hand, no email consent"
//   "We email you once with the materials. Nothing else without your OK."
//
// The sentence itself is rendered in full wherever the contact appears. This
// function only decides which short word goes beside it, so a list of fifty can
// be scanned — it never replaces the sentence, and anything it cannot read with
// confidence comes back 'unknown' ("Read the note") rather than as a guess in
// either direction.

export type ConsentReading = 'none' | 'limited' | 'unknown';

export function readConsent(notice: string | null | undefined): ConsentReading {
  const text = (notice ?? '').trim();
  if (!text) return 'unknown';
  // "no email consent", "no consent to e-mail", "согласия на письмо нет"
  if (/\bno\b[^.]{0,24}\bconsent\b/i.test(text) || /соглас\w*[^.]{0,24}нет/i.test(text)) {
    return 'none';
  }
  // The card page's own wording: one mail, nothing else unasked.
  if (/\bonce\b/i.test(text) && /e-?mail/i.test(text)) return 'limited';
  return 'unknown';
}

export const CONSENT_META: Record<
  ConsentReading,
  { label: string; badge: string; help: string }
> = {
  none: {
    // bg-red-50 / text-red-800 is 7.5:1 on its own background (ui-guidelines §3).
    label: 'No e-mail consent',
    badge: 'bg-red-50 text-red-800 border-red-200',
    help: 'Do not e-mail this person. Call them, or ask again in person.',
  },
  limited: {
    label: 'One mail agreed',
    badge: 'bg-brand-50 text-brand-800 border-brand-200',
    help: 'They agreed to one mail with the materials. Anything beyond that needs their OK.',
  },
  unknown: {
    label: 'Read the note',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    help: 'The note is the only record of what this person agreed to.',
  },
};

// ── Tasks ────────────────────────────────────────────────────────────

export const taskPriorityLabel = (priority: number) => (priority > 0 ? 'High' : 'Normal');

const TASK_SOURCE_LABEL: Record<string, string> = {
  hub: 'Office',
  card: 'From a contact card',
  'migrated-event': 'Migrated calendar event',
};

export const taskSourceLabel = (source: string | null | undefined) =>
  (source && TASK_SOURCE_LABEL[source]) || source || 'Office';

// ── Documents ────────────────────────────────────────────────────────

export const documentKindLabel = (kind: string) => (kind === 'link' ? 'Link' : 'File');
