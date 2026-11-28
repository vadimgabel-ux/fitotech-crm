'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { kgToGrams } from '@/lib/money';

const baseSchema = z.object({
  moduleId: z.string().min(1),
  shelfId: z.string().min(1),
  plantTypeId: z.string().min(1),
  weightKg: z.coerce.number().positive(),
  harvestedAt: z.string().min(1),
  notes: z.string().optional(),
});

function parse(formData: FormData) {
  return baseSchema.safeParse({
    moduleId: formData.get('moduleId'),
    shelfId: formData.get('shelfId'),
    plantTypeId: formData.get('plantTypeId'),
    weightKg: formData.get('weightKg'),
    harvestedAt: formData.get('harvestedAt'),
    notes: formData.get('notes') || undefined,
  });
}

export async function createHarvest(_prev: string | null, formData: FormData) {
  const user = await requireUser();
  const parsed = parse(formData);
  if (!parsed.success) return 'Please fill in all required fields.';

  const shelf = await prisma.shelf.findUnique({ where: { id: parsed.data.shelfId } });
  if (!shelf || shelf.moduleId !== parsed.data.moduleId) return 'Shelf does not belong to module.';

  await prisma.harvestRecord.create({
    data: {
      moduleId: parsed.data.moduleId,
      shelfId: parsed.data.shelfId,
      plantTypeId: parsed.data.plantTypeId,
      weightGrams: kgToGrams(parsed.data.weightKg),
      harvestedAt: new Date(parsed.data.harvestedAt),
      notes: parsed.data.notes?.trim() || null,
      userId: user.id,
    },
  });

  revalidatePath('/harvest');
  redirect('/harvest');
}

export async function updateHarvest(id: string, _prev: string | null, formData: FormData) {
  await requireUser();
  const parsed = parse(formData);
  if (!parsed.success) return 'Please fill in all required fields.';

  const shelf = await prisma.shelf.findUnique({ where: { id: parsed.data.shelfId } });
  if (!shelf || shelf.moduleId !== parsed.data.moduleId) return 'Shelf does not belong to module.';

  await prisma.harvestRecord.update({
    where: { id },
    data: {
      moduleId: parsed.data.moduleId,
      shelfId: parsed.data.shelfId,
      plantTypeId: parsed.data.plantTypeId,
      weightGrams: kgToGrams(parsed.data.weightKg),
      harvestedAt: new Date(parsed.data.harvestedAt),
      notes: parsed.data.notes?.trim() || null,
    },
  });

  revalidatePath('/harvest');
  redirect('/harvest');
}

export async function deleteHarvest(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  await prisma.harvestRecord.delete({ where: { id } });
  revalidatePath('/harvest');
  redirect('/harvest');
}
