'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';

const clientSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: z.string().trim().email().or(z.literal('')).optional(),
  phone: z.string().trim().optional(),
  vatNumber: z.string().trim().toUpperCase().optional(),
  street: z.string().trim().optional(),
  city: z.string().trim().optional(),
  postalCode: z.string().trim().optional(),
  country: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

function parse(formData: FormData) {
  return clientSchema.safeParse({
    name: formData.get('name') ?? '',
    email: formData.get('email') ?? '',
    phone: formData.get('phone') ?? '',
    vatNumber: formData.get('vatNumber') ?? '',
    street: formData.get('street') ?? '',
    city: formData.get('city') ?? '',
    postalCode: formData.get('postalCode') ?? '',
    country: formData.get('country') ?? '',
    notes: formData.get('notes') ?? '',
  });
}

function dataFrom(parsed: z.infer<typeof clientSchema>) {
  return {
    name: parsed.name,
    email: parsed.email || null,
    phone: parsed.phone || null,
    vatNumber: parsed.vatNumber || null,
    street: parsed.street || null,
    city: parsed.city || null,
    postalCode: parsed.postalCode || null,
    country: parsed.country || 'Luxembourg',
    notes: parsed.notes || null,
  };
}

export async function createClient(_prev: string | null, formData: FormData) {
  await requireUser();
  const parsed = parse(formData);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Invalid data.';

  await prisma.client.create({ data: dataFrom(parsed.data) });
  revalidatePath('/clients');
  redirect('/clients');
}

export async function updateClient(id: string, _prev: string | null, formData: FormData) {
  await requireUser();
  const parsed = parse(formData);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Invalid data.';

  await prisma.client.update({ where: { id }, data: dataFrom(parsed.data) });
  revalidatePath('/clients');
  redirect('/clients');
}

export async function toggleClientActive(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const current = await prisma.client.findUnique({ where: { id }, select: { active: true } });
  if (!current) return;
  await prisma.client.update({ where: { id }, data: { active: !current.active } });
  revalidatePath('/clients');
  redirect('/clients');
}
