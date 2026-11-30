'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { fmtDateLux } from '@/lib/date';
import { linkContactToClient } from '@/lib/order-client';
import { isContactKind, type ContactKind } from '@/lib/lead-merge';
import {
  EDITABLE_FIELDS,
  checkVocab,
  emailField,
  looseTextField,
  nameField,
  type EditableField,
} from '@/lib/contact-fields';

// A Contact is a person: somebody met at an expo, come in through the form on
// the site, or a supplier we buy from. `kind` says which of those they are to
// us ("lead" or "supplier") and `role` says what they do. There is no longer a
// second table of people — the `Lead` rows that remain are the record of a
// cold campaign that ended, not relationships anybody is working.

const schema = z.object({
  name: nameField,
  company: looseTextField,
  email: emailField,
  phone: looseTextField,
  role: z.string().trim().optional(),
  city: looseTextField,
  country: looseTextField,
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
    city: formData.get('city') ?? '',
    country: formData.get('country') ?? '',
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
    city: v.city || null,
    country: v.country || null,
    lang: v.lang || 'en',
    owner: v.owner || null,
    eventTag: v.eventTag || null,
    source: v.source || null,
    note: v.note || null,
  };
}

function revalidateContacts(id?: string) {
  // Three lists read the same table (Leads, Suppliers, and Today's count of
  // people nobody has answered), so a write to one person refreshes all of
  // them rather than leaving a stale count on the home screen.
  revalidatePath('/contacts');
  revalidatePath('/suppliers');
  revalidatePath('/today');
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

  const kindRaw = String(formData.get('kind') ?? 'lead');
  const kind: ContactKind = isContactKind(kindRaw) ? kindRaw : 'lead';

  const created = await prisma.contact.create({
    data: { ...dataFrom(parsed.data, formData), kind, source: parsed.data.source || 'manual' },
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
  // Which list to land back on — the one they were just removed from.
  const victim = await prisma.contact.findUnique({ where: { id }, select: { kind: true } });
  // The task links go with the contact (the cascade on TaskContact); the tasks
  // themselves stay.
  await prisma.contact.delete({ where: { id } });
  revalidateContacts();
  redirect(victim?.kind === 'supplier' ? '/suppliers' : '/contacts');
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


// ── Have we got back to them? ───────────────────────────────────────────────
//
// `Lead.status` used to answer this with a five-stage pipeline that nobody
// kept up to date. A tick box and a date answer it honestly: ticking stamps
// the moment, unticking clears it, and the person's page prints the date.

export type ContactedResult =
  | { ok: true; contactedAt: string | null }
  | { ok: false; error: string };

export async function setContactContacted(id: string, on: boolean): Promise<ContactedResult> {
  await requireUser();
  if (typeof id !== 'string' || !id) return { ok: false, error: 'No such person. Reload.' };
  const when = on ? new Date() : null;
  try {
    const exists = await prisma.contact.findUnique({ where: { id }, select: { id: true } });
    if (!exists) return { ok: false, error: 'This person no longer exists. Reload.' };
    await prisma.contact.update({ where: { id }, data: { contactedAt: when } });
  } catch {
    return { ok: false, error: 'Not saved: the server failed. Try again.' };
  }
  revalidateContacts(id);
  return { ok: true, contactedAt: when ? when.toISOString() : null };
}

// ── Make a client ───────────────────────────────────────────────────────────
//
// The matching is src/lib/order-client.ts's, not a second copy of it: on the
// e-mail, never on the name, filling only what is blank on a client that
// already exists. So a lead who had already bought through the webshop links
// to that client instead of becoming a second account, and tapping twice does
// nothing the second time.

export type MakeClientResult =
  | { ok: true; clientId: string; clientName: string; created: boolean; alreadyLinked: boolean }
  | { ok: false; error: string };

export async function makeClientFromContact(id: string): Promise<MakeClientResult> {
  await requireUser();
  if (typeof id !== 'string' || !id) return { ok: false, error: 'No such person. Reload.' };
  try {
    const res = await prisma.$transaction((tx) => linkContactToClient(tx, id));
    if (!res) return { ok: false, error: 'This person no longer exists. Reload.' };
    revalidateContacts(id);
    revalidatePath('/clients');
    revalidatePath(`/clients/${res.clientId}/edit`);
    return {
      ok: true,
      clientId: res.clientId,
      clientName: res.clientName,
      created: res.clientCreated,
      alreadyLinked: res.alreadyLinked,
    };
  } catch {
    return { ok: false, error: 'Not saved: the server failed. Try again.' };
  }
}

// ── Lead or supplier ────────────────────────────────────────────────────────
//
// "kind" is what somebody is to us, and it is the one fact about a person that
// can be wrong on arrival: a card scanned at an expo is filed as a lead, and
// the man was selling substrate. Moving them is one form on their page, not a
// re-entry of the whole person.

export async function setContactKind(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  const raw = String(formData.get('kind') ?? '');
  if (!id || !isContactKind(raw)) return;
  const exists = await prisma.contact.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return;
  await prisma.contact.update({ where: { id }, data: { kind: raw } });
  revalidateContacts(id);
  redirect(`/contacts/${id}`);
}
