// ─────────────────────────────────────────────────────────────────────
// Reading a photographed business card. The photo goes to Claude, the
// fields come back.
//
// This is a suggestion, never a truth: the result is always shown to a human
// for correction before anything is written. One wrong letter in an e-mail
// address turns a contact into rubbish, and only a pair of eyes catches it —
// so there is no autosave here and there never will be.
//
// Ported from the team hub's card-scan.js. Same model, same effort, same schema
// shape, same refusal and unparseable-output handling. Two deliberate changes
// are marked below (`lang`, and the prompt is in English like the rest of this
// app).
// ─────────────────────────────────────────────────────────────────────

import Anthropic from '@anthropic-ai/sdk';

export const CARD_SCAN_MODEL = 'claude-opus-5-5';

/**
 * Hard ceiling on one uploaded photo. The screen states it in words before the
 * camera opens; the upload route enforces it.
 */
export const MAX_CARD_BYTES = 8 * 1024 * 1024;

/** Image types we send to the model (and therefore accept on the upload route). */
export const CARD_SCAN_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type CardScanMime = (typeof CARD_SCAN_MIMES)[number];

/**
 * Who this person is to us, by what their company does. Exactly the hub's five
 * values — they are what the follow-up priority and the stand debrief read.
 */
export const CARD_ROLES = ['seeds', 'parts', 'grower', 'distributor', 'other'] as const;
export type CardRole = (typeof CARD_ROLES)[number];

/**
 * Languages a card can be in. The hub offered `en | cs | ''` because its expo
 * was in Czechia; this CRM keeps contacts in en/fr/de/nl (see ContactForm), and
 * a French card read as English is a wrong first sentence in the follow-up
 * mail. `cs` stays so the hub's imported rows keep their value.
 */
export const CARD_LANGS = ['en', 'fr', 'de', 'nl', 'cs'] as const;
export type CardLang = (typeof CARD_LANGS)[number];

export type CardFields = {
  name: string;
  company: string;
  title: string;
  email: string;
  phone: string;
  website: string;
  role: CardRole;
  note: string;
  lang: CardLang;
};

export type CardScanResult = CardFields & {
  usage: { in: number | null; out: number | null };
};

// Every field is required and the unknown ones come back as an empty string, so
// the answer is always one shape and nothing downstream has to work out what is
// missing.
const SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string', description: "The person's name as printed, without titles" },
    company: { type: 'string', description: 'Company name' },
    title: { type: 'string', description: 'Job title' },
    email: { type: 'string', description: 'E-mail address, lower case' },
    phone: {
      type: 'string',
      description: 'Phone number in international format, if the country code is clear',
    },
    website: { type: 'string', description: 'Website without http://' },
    role: {
      type: 'string',
      enum: [...CARD_ROLES],
      description: 'Who this person is to us, by what their company does',
    },
    note: {
      type: 'string',
      description: 'What the company does, in one line, if the card says so',
    },
    lang: { type: 'string', enum: [...CARD_LANGS, ''], description: 'Language of the card' },
  },
  required: ['name', 'company', 'title', 'email', 'phone', 'website', 'role', 'note', 'lang'],
  additionalProperties: false,
} as const;

const PROMPT = `This is a photograph of a business card, taken at a trade show.

Write out the contact details on it. Anything that is not on the card stays an empty string — do not invent it and do not complete it by guesswork: an empty field is one a person fills in themselves, while an invented address sends a real letter nowhere.

The role field is who this person is to us. We grow greens and microgreens in our own modules, and we sell those modules to customers:
- seeds — seeds, substrates, nutrient solutions, anything we buy in to grow with;
- parts — components: electronics, LEDs, pumps, enclosures, plastics;
- grower — a farm, a greenhouse, a restaurant, a hotel, a chain: somebody who grows themselves or buys greens, and who might buy a module;
- distributor — a distributor, importer, sales agent or reseller;
- other — everything else, including when the card does not make the trade clear.

If the card does not make it clear where somebody belongs, put other rather than guessing.

In note, write in one short line what the company does, if the card shows it (a strapline, a description under the logo). If it does not, leave it empty.`;

let client: Anthropic | null = null;

function apiKey(): string | undefined {
  return process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY || undefined;
}

function getClient(): Anthropic | null {
  if (client) return client;
  const key = apiKey();
  if (!key) return null;
  client = new Anthropic({ apiKey: key });
  return client;
}

/**
 * Whether automatic reading can run at all. When this is false the scan screen
 * still opens and the form still saves — it just says so on screen instead of
 * failing on the first photo.
 */
export const cardScanAvailable = (): boolean => Boolean(apiKey());

const str = (v: unknown) => String(v == null ? '' : v).trim();

/**
 * The model's answer, coerced into the one shape the form expects. Split out
 * from the request so it can be exercised without spending a token.
 */
export function normalizeCardFields(raw: unknown): CardFields {
  const out = (raw ?? {}) as Record<string, unknown>;
  const role = CARD_ROLES.includes(out.role as CardRole) ? (out.role as CardRole) : 'other';
  const lang = CARD_LANGS.includes(out.lang as CardLang) ? (out.lang as CardLang) : 'en';
  return {
    name: str(out.name),
    company: str(out.company),
    title: str(out.title),
    email: str(out.email).toLowerCase(),
    phone: str(out.phone),
    website: str(out.website),
    role,
    note: str(out.note),
    lang,
  };
}

export async function parseCard(base64: string, mediaType: CardScanMime): Promise<CardScanResult> {
  const c = getClient();
  if (!c) throw new Error('Automatic reading is not set up on this server.');

  const res = await c.messages.create({
    model: CARD_SCAN_MODEL,
    max_tokens: 16000,
    // The job is mechanical, so low effort is enough — and the answer comes
    // back noticeably faster, which at a stand beats the last fraction of
    // accuracy.
    output_config: {
      effort: 'low',
      format: { type: 'json_schema', schema: SCHEMA as unknown as Record<string, unknown> },
    },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
          { type: 'text', text: PROMPT },
        ],
      },
    ],
  });

  if (res.stop_reason === 'refusal') {
    throw new Error('The model would not read this image. Type the card in by hand.');
  }

  const text = (res.content ?? [])
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('');

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('The answer did not come back as readable fields. Type the card in by hand.');
  }

  return {
    ...normalizeCardFields(parsed),
    usage: { in: res.usage?.input_tokens ?? null, out: res.usage?.output_tokens ?? null },
  };
}
