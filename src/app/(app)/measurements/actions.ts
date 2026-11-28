'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';

const schema = z
  .object({
    moduleId: z.string().min(1),
    ph: z.string().optional(),
    ppm: z.string().optional(),
    measuredAt: z.string().min(1),
    notes: z.string().optional(),
  })
  .refine((d) => (d.ph && d.ph.trim()) || (d.ppm && d.ppm.trim()), {
    message: 'Enter at least PH or PPM',
    path: ['ph'],
  });

function parse(formData: FormData) {
  return schema.safeParse({
    moduleId: formData.get('moduleId') ?? '',
    ph: formData.get('ph') ?? '',
    ppm: formData.get('ppm') ?? '',
    measuredAt: formData.get('measuredAt') ?? '',
    notes: formData.get('notes') ?? '',
  });
}

function toData(p: z.infer<typeof schema>) {
  const ph = p.ph?.trim() ? new Prisma.Decimal(p.ph.replace(',', '.')) : null;
  const ppmStr = p.ppm?.trim();
  const ppm = ppmStr ? Math.round(Number(ppmStr.replace(',', '.'))) : null;
  return {
    moduleId: p.moduleId,
    ph,
    ppm,
    measuredAt: new Date(p.measuredAt),
    notes: p.notes?.trim() || null,
  };
}

export async function createMeasurement(_prev: string | null, formData: FormData) {
  const user = await requireUser();
  const parsed = parse(formData);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Invalid data.';

  await prisma.measurement.create({
    data: { ...toData(parsed.data), userId: user.id },
  });

  revalidatePath('/measurements');
  redirect('/measurements');
}

export async function updateMeasurement(id: string, _prev: string | null, formData: FormData) {
  await requireUser();
  const parsed = parse(formData);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Invalid data.';

  await prisma.measurement.update({
    where: { id },
    data: toData(parsed.data),
  });

  revalidatePath('/measurements');
  redirect('/measurements');
}

export async function deleteMeasurement(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  await prisma.measurement.delete({ where: { id } });
  revalidatePath('/measurements');
  redirect('/measurements');
}
