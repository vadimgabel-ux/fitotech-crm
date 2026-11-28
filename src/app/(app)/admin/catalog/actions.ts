'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { PlantCategory, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';

// --- Plants -----------------------------------------------------------

const plantSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  category: z.nativeEnum(PlantCategory),
});

export async function createPlant(_prev: string | null, formData: FormData) {
  await requireAdmin();
  const parsed = plantSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Invalid data.';
  try {
    await prisma.plantType.create({ data: parsed.data });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return 'A plant with that name already exists.';
    }
    throw e;
  }
  revalidatePath('/admin/catalog');
  return null;
}

export async function updatePlant(id: string, _prev: string | null, formData: FormData) {
  await requireAdmin();
  const parsed = plantSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Invalid data.';
  try {
    await prisma.plantType.update({ where: { id }, data: parsed.data });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return 'A plant with that name already exists.';
    }
    throw e;
  }
  revalidatePath('/admin/catalog');
  redirect('/admin/catalog');
}

export async function togglePlantActive(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const cur = await prisma.plantType.findUnique({ where: { id }, select: { active: true } });
  if (!cur) return;
  await prisma.plantType.update({ where: { id }, data: { active: !cur.active } });
  revalidatePath('/admin/catalog');
}

// --- Modules ----------------------------------------------------------

const moduleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .regex(/^[A-Z]\d+$/, 'Code must be a letter followed by digits (e.g. M28 or E03)'),
  experimental: z.string().optional(),
  shelves: z.coerce.number().int().min(1).max(20).default(6),
});

export async function createModule(_prev: string | null, formData: FormData) {
  await requireAdmin();
  const parsed = moduleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Invalid data.';

  const experimental = parsed.data.experimental === 'on';
  const shelfCount = parsed.data.shelves;

  try {
    await prisma.growModule.create({
      data: {
        code: parsed.data.code,
        experimental,
        shelves: {
          create: Array.from({ length: shelfCount }, (_, i) => ({ number: i + 1 })),
        },
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return 'A module with that code already exists.';
    }
    throw e;
  }
  revalidatePath('/admin/catalog');
  return null;
}

const moduleEditSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .regex(/^[A-Z]\d+$/, 'Code must be a letter followed by digits (e.g. M28 or E03)'),
  experimental: z.string().optional(),
});

export async function updateModule(id: string, _prev: string | null, formData: FormData) {
  await requireAdmin();
  const parsed = moduleEditSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Invalid data.';
  try {
    await prisma.growModule.update({
      where: { id },
      data: {
        code: parsed.data.code,
        experimental: parsed.data.experimental === 'on',
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return 'A module with that code already exists.';
    }
    throw e;
  }
  revalidatePath('/admin/catalog');
  redirect('/admin/catalog');
}

export async function toggleModuleActive(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const cur = await prisma.growModule.findUnique({ where: { id }, select: { active: true } });
  if (!cur) return;
  await prisma.growModule.update({ where: { id }, data: { active: !cur.active } });
  revalidatePath('/admin/catalog');
}

export async function deleteModule(_prev: string | null, formData: FormData): Promise<string | null> {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  if (!id) return 'Missing module id.';

  const mod = await prisma.growModule.findUnique({
    where: { id },
    include: { _count: { select: { harvests: true, measurements: true } } },
  });
  if (!mod) return 'Module not found.';

  if (mod._count.harvests > 0 || mod._count.measurements > 0) {
    return `Cannot delete ${mod.code}: it has ${mod._count.harvests} harvest record(s) and ${mod._count.measurements} measurement(s). Archive it instead, or delete those records first.`;
  }

  // Shelves cascade-delete via schema relation
  await prisma.growModule.delete({ where: { id } });
  revalidatePath('/admin/catalog');
  redirect('/admin/catalog');
}
