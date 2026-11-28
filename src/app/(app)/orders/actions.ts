'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';

// Order state the office owns. Everything up to PAID is pushed in by the
// website (see src/app/api/external/orders/route.ts); shipping and cancelling
// happen here, by hand, after someone has actually packed or dropped the order.

function refOf(formData: FormData): string {
  return String(formData.get('ref') ?? '').trim().toUpperCase();
}

function revalidateOrder(ref: string) {
  revalidatePath('/orders');
  revalidatePath(`/orders/${ref}`);
}

export async function markOrderShipped(formData: FormData) {
  await requireUser();
  const ref = refOf(formData);
  if (!ref) return;

  const trackingNumber = String(formData.get('trackingNumber') ?? '').trim();
  const carrier = String(formData.get('carrier') ?? '').trim();
  if (!trackingNumber) throw new Error('Tracking number is required to mark an order shipped.');

  const order = await prisma.order.findUnique({ where: { ref }, select: { id: true, status: true } });
  if (!order) throw new Error(`Order ${ref} not found.`);
  if (order.status === 'SHIPPED') return; // idempotent — a double tap is not an error
  if (order.status !== 'PAID') {
    throw new Error(`Order ${ref} is ${order.status.toLowerCase()} — only a paid order can be shipped.`);
  }

  await prisma.order.update({
    where: { id: order.id },
    data: {
      status: 'SHIPPED',
      shippedAt: new Date(),
      trackingNumber,
      carrier: carrier || null,
    },
  });
  revalidateOrder(ref);
}

export async function cancelOrder(formData: FormData) {
  await requireUser();
  const ref = refOf(formData);
  if (!ref) return;

  const order = await prisma.order.findUnique({ where: { ref }, select: { id: true, status: true } });
  if (!order) throw new Error(`Order ${ref} not found.`);
  if (order.status === 'CANCELLED') return;
  if (order.status === 'SHIPPED') {
    throw new Error(`Order ${ref} has already shipped — it cannot be cancelled.`);
  }

  await prisma.order.update({
    where: { id: order.id },
    data: { status: 'CANCELLED', cancelledAt: new Date() },
  });
  revalidateOrder(ref);
}
