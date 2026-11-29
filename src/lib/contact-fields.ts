import { z } from 'zod';

// The rules for a contact's fields, in one place, so the contact form and the
// edit-in-place cells in the list cannot disagree about what is valid. Plain
// module (no 'use server'): both server actions and client code may import it.

export const nameField = z
  .string()
  .trim()
  .min(1, 'A contact needs a name.')
  .max(200, 'A name can be at most 200 characters.');

export const emailField = z
  .string()
  .trim()
  .email('That e-mail address does not look right.')
  .or(z.literal(''))
  .optional();

export const looseTextField = z.string().trim().optional();

/** Role and source are free strings with a label map that falls back to the key. */
export const VOCAB_MAX = 40;

/** The filter value that stands for "not recorded". Never a valid stored key. */
export const VOCAB_NONE = '-';

/**
 * The stored key for a typed role or source: trimmed, inner whitespace
 * collapsed, lower-cased. "Chef", "chef " and "CHEF" are all `chef`, so they can
 * never become three roles. Empty means "not recorded" (null).
 */
export function normaliseVocab(raw: string | null | undefined): string | null {
  const key = (raw ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en');
  return key || null;
}

/** Same as above, but says why a key is refused. */
export function checkVocab(raw: string, what: 'role' | 'source'): { key: string | null; error?: string } {
  const key = normaliseVocab(raw);
  if (key === null) return { key: null };
  if (key.length > VOCAB_MAX) return { key: null, error: `A ${what} can be at most ${VOCAB_MAX} characters.` };
  if (key === VOCAB_NONE) return { key: null, error: `Choose a name for the ${what}, not a dash.` };
  if (/[\u0000-\u001f<>]/.test(key)) return { key: null, error: `A ${what} cannot contain those characters.` };
  return { key };
}

/**
 * What the list may edit in place. Only the two choice fields: everything else
 * about a person is edited inside the contact card (ContactForm). The server
 * action checks against this list itself and refuses anything else.
 */
export const EDITABLE_FIELDS = ['role', 'source'] as const;
export type EditableField = (typeof EDITABLE_FIELDS)[number];
