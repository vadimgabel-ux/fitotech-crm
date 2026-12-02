'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { setDeviceOwner } from '@/lib/devices';

export type DeviceActionState = { ok: boolean; message: string } | null;

const assignSchema = z.object({
  clientId: z.string().trim().min(1),
  deviceId: z.coerce.number().int().positive('Choose a module first.'),
  deviceName: z.string().trim().max(120).optional(),
});

/**
 * Give one module to this client.
 *
 * Who owns a module is written on the equipment server (devices.client_id) —
 * it decides whose app the module appears in and whose cartridges it uses, so
 * there is no copy of it in Postgres to drift. The CRM sends the client's own
 * details along because the equipment server may have to create its side of
 * the record: a webshop buyer becomes a Client here the moment they pay, and
 * has no account over there yet.
 *
 * Any signed-in user may do this, like every other edit on a client's page.
 */
export async function assignDevice(
  _prev: DeviceActionState,
  formData: FormData,
): Promise<DeviceActionState> {
  await requireUser();
  const parsed = assignSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? 'Invalid data.' };
  }
  const { clientId, deviceId, deviceName } = parsed.data;

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: {
      id: true, name: true, email: true, phone: true,
      street: true, postalCode: true, city: true, country: true,
    },
  });
  if (!client) return { ok: false, message: 'This client no longer exists. Reload the page.' };

  const address = [
    client.street,
    [client.postalCode, client.city].filter(Boolean).join(' '),
    client.country,
  ]
    .map((p) => (p ?? '').trim())
    .filter(Boolean)
    .join(', ');

  const r = await setDeviceOwner(deviceId, {
    crmClientId: client.id,
    name: client.name,
    email: client.email,
    phone: client.phone,
    address,
  });
  if (!r.ok) return { ok: false, message: r.message };

  revalidatePath(`/clients/${client.id}/edit`);
  revalidatePath('/admin/equipment');
  const what = deviceName || 'The module';
  const parts = [`${what} is now assigned to ${client.name}`];
  if (r.movedFrom) parts.push(`moved from ${r.movedFrom}`);
  if (r.created) {
    parts.push('an account was created for them on the equipment server — send access from the app when they should log in');
  }
  return { ok: true, message: parts.join(' · ') };
}

const unassignSchema = z.object({
  clientId: z.string().trim().min(1),
  deviceId: z.coerce.number().int().positive(),
  deviceName: z.string().trim().max(120).optional(),
});

/** Take a module back: it belongs to nobody until it is assigned again. */
export async function unassignDevice(
  _prev: DeviceActionState,
  formData: FormData,
): Promise<DeviceActionState> {
  await requireUser();
  const parsed = unassignSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: 'Invalid data.' };
  const { clientId, deviceId, deviceName } = parsed.data;

  const r = await setDeviceOwner(deviceId, null);
  if (!r.ok) return { ok: false, message: r.message };

  revalidatePath(`/clients/${clientId}/edit`);
  revalidatePath('/admin/equipment');
  return { ok: true, message: `${deviceName || 'The module'} is no longer assigned to this client` };
}
