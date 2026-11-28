'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';

const schema = z.object({
  name: z.string().trim().min(1),
  addressLine1: z.string().trim().min(1),
  addressLine2: z.string().trim().optional(),
  postalCode: z.string().trim().optional(),
  city: z.string().trim().optional(),
  country: z.string().trim().min(1),
  vatNumber: z.string().trim().optional(),
  rcsNumber: z.string().trim().optional(),
  iban: z.string().trim().optional(),
  bic: z.string().trim().optional(),
  email: z.string().trim().email(),
  phone: z.string().trim().optional(),
  website: z.string().trim().optional(),
  invoicePrefix: z.string().trim().min(1),
  invoiceNextSequence: z.coerce.number().int().positive(),
  defaultVatRate: z.coerce.number().nonnegative().max(100),
  defaultPaymentDays: z.coerce.number().int().nonnegative().max(365),
  invoiceFooter: z.string().trim().optional(),
});

export async function updateCompany(_prev: string | null, formData: FormData) {
  await requireAdmin();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Invalid data.';

  await prisma.companySettings.update({
    where: { id: 1 },
    data: {
      name: parsed.data.name,
      addressLine1: parsed.data.addressLine1,
      addressLine2: parsed.data.addressLine2 || null,
      postalCode: parsed.data.postalCode || null,
      city: parsed.data.city || null,
      country: parsed.data.country,
      vatNumber: parsed.data.vatNumber || null,
      rcsNumber: parsed.data.rcsNumber || null,
      iban: parsed.data.iban || null,
      bic: parsed.data.bic || null,
      email: parsed.data.email,
      phone: parsed.data.phone || null,
      website: parsed.data.website || null,
      invoicePrefix: parsed.data.invoicePrefix,
      invoiceNextSequence: parsed.data.invoiceNextSequence,
      defaultVatRate: new Prisma.Decimal(parsed.data.defaultVatRate.toFixed(2)),
      defaultPaymentDays: parsed.data.defaultPaymentDays,
      invoiceFooter: parsed.data.invoiceFooter || null,
    },
  });

  revalidatePath('/admin/company');
  redirect('/admin');
}
