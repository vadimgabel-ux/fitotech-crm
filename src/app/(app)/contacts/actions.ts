'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { fmtDateLux } from '@/lib/date';
import { mayWriteTo, permissionLine, withPermissionLine } from '@/lib/office';
import {
  EDITABLE_FIELDS,
  checkVocab,
  emailField,
  looseTextField,
  nameField,
  type EditableField,
} from '@/lib/contact-fields';

// A Contact is a person met at an expo or come in through the card page. It is
// not a Lead (a sales opportunity with a pipeline stage) and not a Client
// (somebody we invoice), and nothing here promotes one into either.

const schema = z.object({
  name: nameField,
  company: looseTextField,
  email: emailField,
  phone: looseTextField,
  role: z.string().trim().optional(),
  lang: z.string().trim().optional(),
  owner: z.string().trim().optional(),
  eventTag: z.string().trim().optional(),
  source: z.string().trim().optional(),
  // Free text on purpose. This sentence is the record of what the person
  // agreed to, so it is stored as whoever met them wrote it — never squeezed
  // into a checkbox that would lose the wording.
  notice: z.string().trim().optional(),
  mailed: z.string().trim().optional(),
  note: z.string().trim().optional(),
});

// The same two keys the list stores: "Chef" typed in the form is `chef`.
function parse(formData: FormData) {
  const role = checkVocab(String(formData.get('role') ?? ''), 'role');
  const source = checkVocab(String(formData.get('source') ?? ''), 'source');
  const bad = role.error ?? source.error;
  if (bad) return { success: false as const, error: { issues: [{ message: bad }] } };
  return schema.safeParse({
    name: formData.get('name') ?? '',
    company: formData.get('company') ?? '',
    email: formData.get('email') ?? '',
    phone: formData.get('phone') ?? '',
    role: role.key ?? '',
    lang: formData.get('lang') ?? '',
    owner: formData.get('owner') ?? '',
    eventTag: formData.get('eventTag') ?? '',
    source: source.key ?? '',
    notice: formData.get('notice') ?? '',
    mailed: formData.get('mailed') ?? '',
    note: formData.get('note') ?? '',
  });
}

function dataFrom(v: z.infer<typeof schema>) {
  return {
    name: v.name,
    company: v.company || null,
    email: v.email ? v.email.toLowerCase() : null,
    phone: v.phone || null,
    role: v.role || null,
    lang: v.lang || 'en',
    owner: v.owner || null,
    eventTag: v.eventTag || null,
    source: v.source || null,
    notice: v.notice || null,
    mailed: v.mailed === 'on',
    note: v.note || null,
  };
}

function revalidateContacts(id?: string) {
  revalidatePath('/contacts');
  if (id) {
    revalidatePath(`/contacts/${id}`);
    revalidatePath(`/contacts/${id}/edit`);
  }
  revalidatePath('/tasks');
}

export async function createContact(_prev: string | null, formData: FormData) {
  await requireUser();
  const parsed = parse(formData);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Could not save this contact.';

  const created = await prisma.contact.create({
    data: { ...dataFrom(parsed.data), source: parsed.data.source || 'manual' },
    select: { id: true },
  });
  revalidateContacts(created.id);
  redirect(`/contacts/${created.id}`);
}

export async function updateContact(id: string, _prev: string | null, formData: FormData) {
  await requireUser();
  const parsed = parse(formData);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Could not save this contact.';

  const exists = await prisma.contact.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return 'That contact no longer exists.';

  await prisma.contact.update({ where: { id }, data: dataFrom(parsed.data) });
  revalidateContacts(id);
  redirect(`/contacts/${id}`);
}

export async function deleteContact(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  // The task links go with the contact (the cascade on TaskContact); the tasks
  // themselves stay.
  await prisma.contact.delete({ where: { id } });
  revalidateContacts();
  redirect('/contacts');
}

// ── Edit in place ───────────────────────────────────────────────────────────
//
// One field at a time, from the list. It runs the same zod rules as the form
// (src/lib/contact-fields.ts) and stores exactly what the form would store:
// e-mail lower-cased, blanks as null, role and source as lower-case keys.

export type FieldResult = { ok: true; value: string | null } | { ok: false; error: string };

export async function updateContactField(
  id: string,
  field: string,
  raw: string,
): Promise<FieldResult> {
  await requireUser();
  if (!(EDITABLE_FIELDS as readonly string[]).includes(field)) {
    return { ok: false, error: 'That field cannot be edited here.' };
  }
  const f = field as EditableField;
  const text = typeof raw === 'string' ? raw : '';

  let value: string | null;
  if (f === 'role' || f === 'source') {
    const v = checkVocab(text, f);
    if (v.error) return { ok: false, error: v.error };
    value = v.key;
  } else {
    const rule = f === 'name' ? nameField : f === 'email' ? emailField : looseTextField;
    const parsed = rule.safeParse(text);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Could not save this.' };
    }
    const v = (parsed.data ?? '') as string;
    value = f === 'email' ? (v ? v.toLowerCase() : null) : v || null;
  }

  try {
    const exists = await prisma.contact.findUnique({ where: { id }, select: { id: true } });
    if (!exists) return { ok: false, error: 'This contact no longer exists. Reload.' };
    // `name` is required, so it is never null here (min(1) above).
    await prisma.contact.update({ where: { id }, data: { [f]: value } });
  } catch {
    return { ok: false, error: 'Not saved: the server failed. Try again.' };
  }
  revalidateContacts(id);
  return { ok: true, value };
}

// ── Permission to write ─────────────────────────────────────────────────────
//
// Records that somebody agreed to be written to, or took it back. There is no
// column for it: the decision is a stamped line appended to `Contact.notice`
// (see permissionLine in src/lib/office.ts), which readConsent reads back, so
// the badge, the list filter and anything that later gates a compose box all
// agree. The line carries the date (Luxembourg) and who recorded it.

export async function recordWritePermission(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get('id') ?? '');
  const intent = formData.get('intent') === 'withdraw' ? 'withdraw' : 'grant';
  if (!id) return;

  const contact = await prisma.contact.findUnique({ where: { id }, select: { notice: true } });
  if (!contact) return;
  // Pressing the same button twice (a second tab, a retry) must not stack
  // identical lines: only record a change.
  const already = mayWriteTo(contact.notice);
  if ((intent === 'grant') === already) {
    revalidateContacts(id);
    return;
  }

  const who = user.name || user.email || 'unknown user';
  const line = permissionLine(intent === 'grant' ? 'granted' : 'withdrawn', fmtDateLux(new Date()), who);
  await prisma.contact.update({
    where: { id },
    data: { notice: withPermissionLine(contact.notice, line) },
  });
  revalidateContacts(id);
}
