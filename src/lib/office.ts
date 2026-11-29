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

export type ConsentReading = 'none' | 'limited' | 'granted' | 'unknown';

// The record of an explicit grant or withdrawal is a stamped line appended to
// the notice, one per decision, newest last:
//
//   Permission to write: granted — recorded 29 Nov 2026 by Vadim.
//   Permission to write: withdrawn — recorded 02 Dec 2026 by Vadim.
//
// The line that starts `Permission to write:` is read first and the newest one
// wins, so the badge, the filter and anything that later decides whether a
// compose box may open all go through this one function. The wording of the
// original note stays above it, untouched: who said what, and when, is the
// part that matters if the position is ever questioned.
const PERMISSION_LINE = /^Permission to write: (granted|withdrawn)\b.*$/gim;

export function permissionLine(
  kind: 'granted' | 'withdrawn',
  date: string,
  who: string,
): string {
  return `Permission to write: ${kind} \u2014 recorded ${date} by ${who.replace(/\s+/g, ' ').trim()}.`;
}

/** Append a stamped line to a notice, on a line of its own. */
export function withPermissionLine(notice: string | null | undefined, line: string): string {
  const base = (notice ?? '').trimEnd();
  return base ? `${base}\n${line}` : line;
}

export function readConsent(notice: string | null | undefined): ConsentReading {
  const raw = (notice ?? '').trim();
  if (!raw) return 'unknown';
  const stamps = [...raw.matchAll(PERMISSION_LINE)];
  const last = stamps.length ? stamps[stamps.length - 1][1].toLowerCase() : null;
  if (last === 'granted') return 'granted';
  // Everything but the stamped lines is the original wording.
  const text = raw.replace(PERMISSION_LINE, '').trim();
  const reading = readOriginal(text);
  // A withdrawal is explicit: whatever the old wording allowed, it no longer does.
  if (last === 'withdrawn') return reading === 'granted' || reading === 'unknown' ? 'none' : reading;
  return reading;
}

function readOriginal(text: string): ConsentReading {
  if (!text) return 'unknown';
  // "no email consent", "no consent to e-mail", "согласия на письмо нет"
  if (/\bno\b[^.]{0,24}\bconsent\b/i.test(text) || /соглас\w*[^.]{0,24}нет/i.test(text)) {
    return 'none';
  }
  // The card page's own wording: one mail, nothing else unasked.
  if (/\bonce\b/i.test(text) && /e-?mail/i.test(text)) return 'limited';
  // A positive grant in free wording, recognised only when nothing in the
  // sentence narrows or negates it. "OK to contact by e-mail" qualifies; "ok,
  // but only this offer" does not and stays 'unknown' for a person to read.
  if (
    /\b(consent(s|ed)?|agree[sd]?|permission|allow(s|ed)?|ok(ay)?)\b/i.test(text) &&
    /\b(e-?mail|contact|write|newsletter)\b/i.test(text) &&
    !/\b(no|not|never|without|nothing|only|once|except|unless|don'?t)\b|\u043d\u0435\u0442/i.test(text)
  ) {
    return 'granted';
  }
  return 'unknown';
}

/**
 * The three states the list shows. 'unknown' (a note nobody can read with
 * confidence) is the most restrictive state: the list never guesses in the
 * direction that gets a mail sent.
 */
export type ConsentState = 'none' | 'limited' | 'granted';

export function consentState(notice: string | null | undefined): ConsentState {
  const r = readConsent(notice);
  return r === 'unknown' ? 'none' : r;
}

/** May somebody here write to this person? Only a recorded grant says yes. */
export const mayWriteTo = (notice: string | null | undefined) => readConsent(notice) === 'granted';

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
    // Not green, and not "agreed": the automatic mail with the materials is all
    // they said yes to, and it says nothing about anyone writing to them.
    label: 'One automatic mail only',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    help: 'They agreed to one automatic mail with the materials, and nothing else. That is not permission for you to write to them: anything beyond it needs their OK.',
  },
  granted: {
    label: 'Permission on record',
    badge: 'bg-brand-50 text-brand-800 border-brand-200',
    help: 'The note records that they agreed to be written to. Read it before you write, to see what they agreed to.',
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
