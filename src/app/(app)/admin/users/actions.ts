'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';

const createSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  name: z.string().trim().min(1),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.nativeEnum(Role),
});

const updateSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  name: z.string().trim().min(1),
  password: z.string().optional(),
  role: z.nativeEnum(Role),
});

export async function createUser(_prev: string | null, formData: FormData) {
  await requireAdmin();
  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Invalid data.';

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) return 'A user with this email already exists.';

  await prisma.user.create({
    data: {
      email: parsed.data.email,
      name: parsed.data.name,
      role: parsed.data.role,
      passwordHash: await bcrypt.hash(parsed.data.password, 10),
    },
  });

  revalidatePath('/admin/users');
  redirect('/admin/users');
}

export async function updateUser(id: string, _prev: string | null, formData: FormData) {
  await requireAdmin();
  const parsed = updateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Invalid data.';

  const patch: Record<string, unknown> = {
    email: parsed.data.email,
    name: parsed.data.name,
    role: parsed.data.role,
  };
  if (parsed.data.password && parsed.data.password.length > 0) {
    if (parsed.data.password.length < 8) return 'Password must be at least 8 characters';
    patch.passwordHash = await bcrypt.hash(parsed.data.password, 10);
  }

  await prisma.user.update({ where: { id }, data: patch });

  revalidatePath('/admin/users');
  redirect('/admin/users');
}

export async function toggleUserActive(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get('id') ?? '');
  if (!id || id === admin.id) return;
  const current = await prisma.user.findUnique({ where: { id }, select: { active: true } });
  if (!current) return;
  await prisma.user.update({ where: { id }, data: { active: !current.active } });
  revalidatePath('/admin/users');
  redirect('/admin/users');
}
