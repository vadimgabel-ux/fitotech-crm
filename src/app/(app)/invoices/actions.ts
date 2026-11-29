'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { InvoiceStatus, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { claimInvoiceNumber, computeLine, computeTotals, type LineInput } from '@/lib/invoice';

const lineSchema = z.object({
  productId: z.string().nullable(),
  description: z.string().trim().min(1),
  quantity: z.number().int().positive(),
  unit: z.string().trim().default('pcs'),
  unitPriceCents: z.number().int().nonnegative(),
  vatRate: z.number().nonnegative().max(100),
  priceIncludesVat: z.boolean().default(false),
});

const invoiceSchema = z.object({
  clientId: z.string().min(1),
  issuedAt: z.string().min(1),
  dueAt: z.string().optional(),
  notes: z.string().optional(),
  items: z.array(lineSchema).min(1, 'Add at least one line item'),
});

type InvoicePayload = z.infer<typeof invoiceSchema>;

function parsePayload(raw: FormDataEntryValue | null): InvoicePayload | null {
  if (typeof raw !== 'string') return null;
  try {
    return invoiceSchema.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}

async function buildData(payload: InvoicePayload) {
  const lines = payload.items.map((l: LineInput) => computeLine(l));
  const totals = computeTotals(lines);
  return { lines, totals };
}

export async function createInvoice(
  _prev: string | null,
  formData: FormData,
): Promise<string | null> {
  const user = await requireUser();
  const payload = parsePayload(formData.get('payload'));
  if (!payload) return 'Invalid data — please check the form.';

  const { lines, totals } = await buildData(payload);

  const invoice = await prisma.$transaction(async (tx) => {
    const { number, sequence } = await claimInvoiceNumber(tx);
    return tx.invoice.create({
      data: {
        number,
        sequence,
        clientId: payload.clientId,
        issuedAt: new Date(payload.issuedAt),
        dueAt: payload.dueAt ? new Date(payload.dueAt) : null,
        notes: payload.notes?.trim() || null,
        status: InvoiceStatus.DRAFT,
        subtotalCents: totals.subtotalCents,
        vatCents: totals.vatCents,
        totalCents: totals.totalCents,
        createdById: user.id,
        items: {
          create: lines.map((l, i) => ({
            productId: l.productId,
            description: l.description,
            quantity: l.quantity,
            unit: l.unit,
            unitPriceCents: l.unitPriceCents,
            vatRate: new Prisma.Decimal(l.vatRate.toFixed(2)),
            priceIncludesVat: l.priceIncludesVat,
            subtotalCents: l.subtotalCents,
            vatCents: l.vatCents,
            totalCents: l.totalCents,
            position: i,
          })),
        },
      },
    });
  });

  revalidatePath('/invoices');
  redirect(`/invoices/${invoice.id}`);
}

export async function updateInvoice(
  id: string,
  _prev: string | null,
  formData: FormData,
): Promise<string | null> {
  await requireUser();
  const payload = parsePayload(formData.get('payload'));
  if (!payload) return 'Invalid data — please check the form.';

  const existing = await prisma.invoice.findUnique({ where: { id }, select: { status: true } });
  if (!existing) return 'Invoice not found.';

  const { lines, totals } = await buildData(payload);

  await prisma.$transaction(async (tx) => {
    await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
    await tx.invoice.update({
      where: { id },
      data: {
        clientId: payload.clientId,
        issuedAt: new Date(payload.issuedAt),
        dueAt: payload.dueAt ? new Date(payload.dueAt) : null,
        notes: payload.notes?.trim() || null,
        subtotalCents: totals.subtotalCents,
        vatCents: totals.vatCents,
        totalCents: totals.totalCents,
        items: {
          create: lines.map((l, i) => ({
            productId: l.productId,
            description: l.description,
            quantity: l.quantity,
            unit: l.unit,
            unitPriceCents: l.unitPriceCents,
            vatRate: new Prisma.Decimal(l.vatRate.toFixed(2)),
            priceIncludesVat: l.priceIncludesVat,
            subtotalCents: l.subtotalCents,
            vatCents: l.vatCents,
            totalCents: l.totalCents,
            position: i,
          })),
        },
      },
    });
  });

  revalidatePath('/invoices');
  revalidatePath(`/invoices/${id}`);
  redirect(`/invoices/${id}`);
}

export async function deleteInvoice(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  await prisma.invoice.delete({ where: { id } });
  revalidatePath('/invoices');
  redirect('/invoices');
}

export async function cloneInvoice(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;

  const src = await prisma.invoice.findUnique({
    where: { id },
    include: { items: { orderBy: { position: 'asc' } } },
  });
  if (!src) return;

  const company = await prisma.companySettings.findUniqueOrThrow({ where: { id: 1 } });
  const issuedAt = new Date();
  const dueAt = new Date(issuedAt);
  dueAt.setDate(dueAt.getDate() + company.defaultPaymentDays);

  const clone = await prisma.$transaction(async (tx) => {
    const { number, sequence } = await claimInvoiceNumber(tx);
    return tx.invoice.create({
      data: {
        number,
        sequence,
        clientId: src.clientId,
        issuedAt,
        dueAt,
        notes: src.notes,
        status: InvoiceStatus.DRAFT,
        subtotalCents: src.subtotalCents,
        vatCents: src.vatCents,
        totalCents: src.totalCents,
        createdById: user.id,
        items: {
          create: src.items.map((it) => ({
            productId: it.productId,
            description: it.description,
            quantity: it.quantity,
            unit: it.unit,
            unitPriceCents: it.unitPriceCents,
            vatRate: it.vatRate,
            priceIncludesVat: it.priceIncludesVat,
            subtotalCents: it.subtotalCents,
            vatCents: it.vatCents,
            totalCents: it.totalCents,
            position: it.position,
          })),
        },
      },
    });
  });

  revalidatePath('/invoices');
  redirect(`/invoices/${clone.id}/edit`);
}

export async function setInvoiceStatus(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  const status = String(formData.get('status') ?? '') as InvoiceStatus;
  if (!id || !Object.values(InvoiceStatus).includes(status)) return;

  const patch: Prisma.InvoiceUpdateInput = { status };
  if (status === InvoiceStatus.SENT) patch.sentAt = new Date();
  if (status === InvoiceStatus.PAID) patch.paidAt = new Date();

  await prisma.invoice.update({ where: { id }, data: patch });
  revalidatePath('/invoices');
  revalidatePath(`/invoices/${id}`);
}

export async function sendInvoiceEmail(
  _prev: string | null,
  formData: FormData,
): Promise<string | null> {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return 'Missing invoice id.';

  const { sendInvoiceByEmail } = await import('@/lib/invoice-email');
  try {
    await sendInvoiceByEmail(id);
  } catch (err) {
    return err instanceof Error ? err.message : 'Failed to send invoice.';
  }

  revalidatePath('/invoices');
  revalidatePath(`/invoices/${id}`);
  redirect(`/invoices/${id}?sent=1`);
}
