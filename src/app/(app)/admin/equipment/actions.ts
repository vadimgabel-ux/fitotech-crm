'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/session';
import { setEquipmentClientLink } from '@/lib/devices';

const schema = z.object({
  equipmentClientId: z.coerce.number().int().positive(),
  // "" means unlink. Anything else must be a CRM client that exists —
  // writing a dangling id into the equipment server would leave a link
  // that resolves to nothing and no screen to notice it.
  crmClientId: z.string().trim(),
  // Only present for an equipment client that has no name yet, and only
  // sent on when it is non-empty: an absent field leaves the name alone.
  company: z.string().trim().max(120).optional(),
});

/**
 * Point one equipment-server client at one CRM client, or clear the link.
 *
 * The write happens on the equipment server, in `clients.crm_client_id`.
 * That column is the single source of truth for this relationship: it
 * already existed, and six code paths over there read it to decide which
 * CRM client to allocate cartridges to and whose balance to charge. A
 * second copy in Postgres would be a second truth, and the first time the
 * two disagreed somebody would be billed for somebody else's cartridges.
 *
 * So the CRM writes through rather than keeping its own column, and there
 * is no Prisma migration behind this screen.
 */
export async function linkEquipmentClient(
  _prev: { ok: boolean; message: string } | null,
  formData: FormData,
): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? 'Invalid data.' };
  }
  const { equipmentClientId, crmClientId, company } = parsed.data;
  // No full stop after a company name: half of them end in "S.A." already
  // and "Linked to RESUMA S.A.." is the kind of detail that makes a screen
  // look unfinished. Clauses are joined with a middle dot instead.
  const named = company ? ` · named ${company} on the equipment server` : '';

  if (crmClientId) {
    const client = await prisma.client.findUnique({
      where: { id: crmClientId },
      select: { id: true, name: true },
    });
    if (!client) return { ok: false, message: 'That CRM client no longer exists. Reload the page.' };

    const result = await setEquipmentClientLink(equipmentClientId, crmClientId, company);
    if (!result.ok) return { ok: false, message: result.message };
    revalidatePath('/admin/equipment');
    revalidatePath(`/clients/${crmClientId}/edit`);
    return { ok: true, message: `Linked to ${client.name}${named}` };
  }

  const result = await setEquipmentClientLink(equipmentClientId, null, company);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath('/admin/equipment');
  return { ok: true, message: `Link removed${named}` };
}
