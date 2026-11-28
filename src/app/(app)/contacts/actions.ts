'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';

// A Contact is a person met at an expo or come in through the card page. It is
// not a Lead (a sales opportunity with a pipeline stage) and not a Client
// (somebody we invoice), and nothing here promotes one into either.

const schema = z.object({
  name: z.string().trim().min(1, 'A contact needs a name.'),
  company: z.string().trim().optional(),
  email: z
    .string()
    .trim()
    .email('That e-mail address does not look right.')
    .or(z.literal(''))
    .optional(),
  phone: z.string().trim().optional(),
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

function parse(formData: FormData) {
  return schema.safeParse({
    name: formData.get('name') ?? '',
    company: formData.get('company') ?? '',
    email: formData.get('email') ?? '',
    phone: formData.get('phone') ?? '',
    role: formData.get('role') ?? '',
    lang: formData.get('lang') ?? '',
    owner: formData.get('owner') ?? '',
    eventTag: formData.get('eventTag') ?? '',
    source: formData.get('source') ?? '',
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
