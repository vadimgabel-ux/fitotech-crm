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

/**
 * A stored key shown to a person. Keys are lower-case (see contact-fields.ts),
 * so a value somebody typed ("sous chef") reads as a word ("Sous chef") rather
 * than as a database key. Known keys never reach this: they have a label.
 */
export const humaniseKey = (raw: string) => raw.charAt(0).toLocaleUpperCase('en') + raw.slice(1);

export const contactSourceShort = (source: string | null | undefined) =>
  (source && CONTACT_SOURCE[source]?.short) || (source ? humaniseKey(source) : 'Unknown');

export const contactSourceLong = (source: string | null | undefined) =>
  (source && CONTACT_SOURCE[source]?.long) ||
  (source ? `Source: ${humaniseKey(source)}` : 'Source unknown');

/** The sources the contact form has always offered, as [key, form label]. */
export const CONTACT_SOURCES = ['scan', 'card', 'manual'] as const;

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
  (role && CONTACT_ROLE_LABEL[role]) || (role ? humaniseKey(role) : null);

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
