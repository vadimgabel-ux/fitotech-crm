'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { fmtDateLux } from '@/lib/date';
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
  // "__new" is the picker's own sentinel for "let me type one"; it must never
  // reach the database as a role or a source of its own.
  const raw = (field: string) => {
    const v = String(formData.get(field) ?? '');
    return v === '__new' ? '' : v;
  };
  const role = checkVocab(raw('role'), 'role');
  const source = checkVocab(raw('source'), 'source');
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

function dataFrom(v: z.infer<typeof schema>, formData?: FormData) {
  // notice and mailed are no longer on the contact form. They still hold the
  // sentences collected before the consent field was removed, so a save must
  // leave them alone rather than blanking them — only write them when the
  // submitted form actually carried the field.
  const consent =
    formData && formData.has('notice')
      ? { notice: v.notice || null, mailed: v.mailed === 'on' }
      : {};
  return {
    ...consent,
    name: v.name,
    company: v.company || null,
    email: v.email ? v.email.toLowerCase() : null,
    phone: v.phone || null,
    role: v.role || null,
    lang: v.lang || 'en',
    owner: v.owner || null,
    eventTag: v.eventTag || null,
    source: v.source || null,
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
    data: { ...dataFrom(parsed.data, formData), source: parsed.data.source || 'manual' },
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

  await prisma.contact.update({ where: { id }, data: dataFrom(parsed.data, formData) });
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
// Role and source only, from the list; the rest of a person is edited in the
// contact card. It stores exactly what the form would store: lower-case keys,
// blank as null. The field name comes from the client, so it is checked here
// against EDITABLE_FIELDS and never trusted.

export type FieldResult = { ok: true; value: string | null } | { ok: false; error: string };

export async function updateContactField(
  id: string,
  field: string,
  raw: string,
): Promise<FieldResult> {
  await requireUser();
  if (typeof field !== 'string' || !(EDITABLE_FIELDS as readonly string[]).includes(field)) {
    return { ok: false, error: 'That field cannot be edited here. Open the contact to change it.' };
  }
  const f = field as EditableField;
  const text = typeof raw === 'string' ? raw : '';

  const v = checkVocab(text, f);
  if (v.error) return { ok: false, error: v.error };
  const value = v.key;

  try {
    const exists = await prisma.contact.findUnique({ where: { id }, select: { id: true } });
    if (!exists) return { ok: false, error: 'This contact no longer exists. Reload.' };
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

