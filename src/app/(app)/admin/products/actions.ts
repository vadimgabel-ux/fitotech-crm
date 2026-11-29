'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';

const schema = z.object({
  name: z.string().trim().min(1),
  sku: z.string().trim().optional(),
  plantTypeId: z.string().optional(),
  packageWeightGrams: z.string().optional(),
  unit: z.string().trim().default('pcs'),
  priceEuros: z.string().min(1),
  defaultVatRate: z.coerce.number().nonnegative().max(100),
  // A checkbox is absent from the form data when unticked, hence the default.
  priceIncludesVat: z.enum(['on']).optional(),
});

function parse(formData: FormData) {
  return schema.safeParse(Object.fromEntries(formData));
}

function toData(parsed: z.infer<typeof schema>) {
  const cents = Math.round(Number(parsed.priceEuros.replace(',', '.')) * 100);
  if (!Number.isFinite(cents) || cents < 0) throw new Error('Invalid price');
  const weight = parsed.packageWeightGrams?.trim()
    ? Number(parsed.packageWeightGrams)
    : null;
  return {
    name: parsed.name,
    sku: parsed.sku?.trim() || null,
    plantTypeId: parsed.plantTypeId?.trim() || null,
    packageWeightGrams: weight && Number.isFinite(weight) ? Math.round(weight) : null,
    unit: parsed.unit || 'pcs',
    defaultPriceCents: cents,
    defaultVatRate: new Prisma.Decimal(parsed.defaultVatRate.toFixed(2)),
    priceIncludesVat: parsed.priceIncludesVat === 'on',
  };
}

export async function createProduct(_prev: string | null, formData: FormData) {
  await requireAdmin();
  const parsed = parse(formData);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Invalid data.';
  try {
    await prisma.product.create({ data: toData(parsed.data) });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return 'A product with that name or SKU already exists.';
    }
    throw e;
  }
  revalidatePath('/admin/products');
  redirect('/admin/products');
}

export async function updateProduct(id: string, _prev: string | null, formData: FormData) {
  await requireAdmin();
  const parsed = parse(formData);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Invalid data.';
  try {
    await prisma.product.update({ where: { id }, data: toData(parsed.data) });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return 'A product with that name or SKU already exists.';
    }
    throw e;
  }
  revalidatePath('/admin/products');
  redirect('/admin/products');
}

export async function toggleProductActive(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const current = await prisma.product.findUnique({ where: { id }, select: { active: true } });
  if (!current) return;
  await prisma.product.update({ where: { id }, data: { active: !current.active } });
  revalidatePath('/admin/products');
  redirect('/admin/products');
}
