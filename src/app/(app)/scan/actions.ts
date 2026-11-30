'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUser } from '@/lib/session';
import { CARD_LANGS, CARD_ROLES, type CardRole } from '@/lib/card-scan';
import {
  findByEmail,
  saveScannedCard,
  type Duplicate,
} from '@/lib/card-contacts';
import { CARD_PHOTO_NAME, cardPhotoExists, cardPhotoSize } from '@/lib/card-photo';

// Saving a scanned card. Everything that reaches here was read by the model and
// then looked at by a person: the fields in this form are what they decided,
// not what the model said, and this is the first moment anything is written.

const schema = z.object({
  name: z.string().trim().min(2, 'A contact needs a name — type it off the card.'),
  company: z.string().trim().max(200).optional(),
  title: z.string().trim().max(120).optional(),
  email: z
    .string()
    .trim()
    .email('That e-mail address does not look right. Check it against the card.')
    .or(z.literal(''))
    .optional(),
  phone: z.string().trim().max(60).optional(),
  website: z.string().trim().max(200).optional(),
  role: z.string().trim().optional(),
  note: z.string().trim().max(500).optional(),
  lang: z.string().trim().optional(),
  // The consent sentence, editable on the form: if the person said out loud
  // that we may write to them, that is worth recording in their words.
  notice: z.string().trim().max(500).optional(),
  eventTag: z.string().trim().max(120).optional(),
  photo: z.string().trim().max(80).optional(),
  photoFilename: z.string().trim().max(200).optional(),
  photoMime: z.string().trim().max(80).optional(),
  followUp: z.string().trim().optional(),
  allowDuplicate: z.string().trim().optional(),
});

export type ScanSaveState =
  | null
  | {
      ok: true;
      contactId: string;
      taskId: string | null;
      name: string;
      company: string | null;
      followUpCreated: boolean;
    }
  | { ok: false; error: string; duplicate?: Duplicate };

export async function saveScannedContact(
  _prev: ScanSaveState,
  formData: FormData,
): Promise<ScanSaveState> {
  const user = await requireUser();

  const parsed = schema.safeParse({
    name: formData.get('name') ?? '',
    company: formData.get('company') ?? '',
    title: formData.get('title') ?? '',
    email: formData.get('email') ?? '',
    phone: formData.get('phone') ?? '',
    website: formData.get('website') ?? '',
    role: formData.get('role') ?? '',
    note: formData.get('note') ?? '',
    lang: formData.get('lang') ?? '',
    notice: formData.get('notice') ?? '',
    eventTag: formData.get('eventTag') ?? '',
    photo: formData.get('photo') ?? '',
    photoFilename: formData.get('photoFilename') ?? '',
    photoMime: formData.get('photoMime') ?? '',
    followUp: formData.get('followUp') ?? '',
    allowDuplicate: formData.get('allowDuplicate') ?? '',
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Could not save this card.' };
  }
  const v = parsed.data;
  const email = (v.email ?? '').toLowerCase();

  // The one check that stands between fifty cards and two rows for the same
  // person. Overridable, because being stuck in front of a stranger is worse
  // than a duplicate — but only on a second, deliberate tap.
  if (email && v.allowDuplicate !== 'on') {
    const duplicate = await findByEmail(email);
    if (duplicate) {
      return {
        ok: false,
        error:
          duplicate.kind === 'contact'
            ? `${duplicate.name} is already in People with that e-mail address.`
            : `${duplicate.name} was cold-mailed at that address in the old campaign.`,
        duplicate,
      };
    }
  }

  // A stored photo name is only accepted if it has our shape and the file is
  // actually there: a row pointing at nothing is worse than a row with no photo.
  let photo: string | null = null;
  let photoSize: number | null = null;
  if (v.photo && CARD_PHOTO_NAME.test(v.photo) && (await cardPhotoExists(v.photo))) {
    photo = v.photo;
    photoSize = await cardPhotoSize(v.photo);
  }

  const role = CARD_ROLES.includes((v.role ?? '') as CardRole) ? (v.role as CardRole) : '';
  const lang = CARD_LANGS.includes((v.lang ?? '') as (typeof CARD_LANGS)[number])
    ? (v.lang as string)
    : 'en';

  try {
    const saved = await saveScannedCard({
      name: v.name,
      company: v.company ?? '',
      title: v.title ?? '',
      email,
      phone: v.phone ?? '',
      website: v.website ?? '',
      role,
      note: v.note ?? '',
      lang,
      // An empty consent box is not "no record": a paper card is a paper card.
      notice: v.notice || '',
      eventTag: v.eventTag ?? '',
      owner: (user.name || user.email || null) as string | null,
      userId: (user as { id?: string }).id ?? null,
      followUp: v.followUp === 'on',
      photo,
      photoFilename: v.photoFilename || null,
      photoMime: v.photoMime || null,
      photoSize,
    });

    revalidatePath('/contacts');
    revalidatePath('/today');
    revalidatePath('/tasks');
    if (saved.taskId) revalidatePath(`/tasks/${saved.taskId}`);

    return {
      ok: true,
      contactId: saved.contactId,
      taskId: saved.taskId,
      name: v.name,
      company: v.company || null,
      followUpCreated: Boolean(saved.taskId),
    };
  } catch (e) {
    console.error('[scan] save failed:', e instanceof Error ? e.message : e);
    return { ok: false, error: 'Could not save. Check your connection and try again.' };
  }
}
