'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { attachOrderToClient, detachOrderFromClient } from '@/lib/order-client';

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

// ─────────────────────────────────────────────────────────────────────
// Manual override of the automatic e-mail match (src/lib/order-client.ts).
//
// Someone buys from a work address one week and a home address the next, so
// the match is sometimes the wrong person. Both halves go through the shared
// module rather than writing clientId here, so the rules stay in one file.
// ─────────────────────────────────────────────────────────────────────

function alsoRevalidateClient(clientId: string | null) {
  revalidatePath('/clients');
  if (clientId) revalidatePath(`/clients/${clientId}/edit`);
}

export async function attachOrderClient(formData: FormData) {
  await requireUser();
  const ref = refOf(formData);
  const clientId = String(formData.get('clientId') ?? '').trim();
  if (!ref) return;
  if (!clientId) throw new Error('Pick a client before saving.');

  const before = await prisma.order.findUnique({ where: { ref }, select: { clientId: true } });
  const result = await attachOrderToClient(prisma, ref, clientId);

  revalidateOrder(ref);
  alsoRevalidateClient(result.clientId);
  alsoRevalidateClient(before?.clientId ?? null);
}

export async function detachOrderClient(formData: FormData) {
  await requireUser();
  const ref = refOf(formData);
  if (!ref) return;

  const result = await detachOrderFromClient(prisma, ref);

  revalidateOrder(ref);
  alsoRevalidateClient(result.previousClientId);
}
