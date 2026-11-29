'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { LeadStatus, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { leadListWhere, type LeadFilterKey } from './filters';

const STATUSES: LeadStatus[] = ['NEW', 'CONTACTED', 'DEMO', 'WON', 'LOST'];

// Every screen that shows a lead or counts one.
function revalidateLeads(id?: string) {
  revalidatePath('/leads');
  revalidatePath('/today');
  if (id) revalidatePath(`/leads/${id}`);
}

export async function setLeadStatus(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  const status = String(formData.get('status') ?? '') as LeadStatus;
  if (!id || !STATUSES.includes(status)) return;
  await prisma.lead.update({ where: { id }, data: { status } });
  revalidateLeads(id);
}

// Edit a lead's contact fields (fixes missing / unverified details).
export async function updateLead(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const s = (k: string) => String(formData.get(k) ?? '').trim();
  const email = s('email');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Invalid email address');
  }
  await prisma.lead.update({
    where: { id },
    data: {
      name: s('name') || undefined,
      venue: s('venue') || null,
      email: email || null,
      phone: s('phone') || null,
      city: s('city') || null,
      linkedinUrl: s('linkedinUrl') || null,
      instagramHandle: s('instagramHandle') || null,
      notes: s('notes') || null,
    },
  });
  revalidateLeads(id);
}

// Toggle "Chef Ambassador candidate" on a lead (a bespoke, premium pitch).
export async function setAmbassador(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const on = String(formData.get('on') ?? '') === '1';
  await prisma.lead.update({ where: { id }, data: { isAmbassador: on } });
  revalidateLeads(id);
}

// ─────────────────────────────────────────────────────────────────────
// Archiving — the only way a lead leaves the list.
//
// Nothing here deletes anything. `archivedAt` is set or cleared, and that is
// the whole of it: the lead keeps its name, its notes, its tasks and the record
// of what was sent to it, and comes back in one tap. That is why neither
// direction asks for confirmation on a single lead — there is nothing to
// confirm. The bulk form below is a different matter and does ask.
// ─────────────────────────────────────────────────────────────────────

export async function archiveLead(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  await prisma.lead.updateMany({ where: { id, archivedAt: null }, data: { archivedAt: new Date() } });
  revalidateLeads(id);
}

export async function unarchiveLead(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  await prisma.lead.updateMany({
    where: { id, archivedAt: { not: null } },
    data: { archivedAt: null },
  });
  revalidateLeads(id);
}

/**
 * Archive (or un-archive) every lead the list is showing right now.
 *
 * The filter travels, not the ids: a list of 500 hidden inputs is a request
 * body that a van connection drops, and an id that arrived from a stale page
 * would archive a lead that has since moved. The `where` is rebuilt here from
 * the same helper the page used, so "these 112" means exactly the rows that
 * were on screen under that filter.
 */
export async function archiveLeadsInFilter(formData: FormData) {
  await requireUser();
  const filter = String(formData.get('filter') ?? 'all') as LeadFilterKey;
  const where: Prisma.LeadWhereInput = leadListWhere(filter);

  if (filter === 'ARCHIVED') {
    await prisma.lead.updateMany({ where, data: { archivedAt: null } });
  } else {
    await prisma.lead.updateMany({ where, data: { archivedAt: new Date() } });
  }
  revalidateLeads();
}

// Convert a lead into a billing Client and mark the lead WON (linked).
export async function convertLeadToClient(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const lead = await prisma.lead.findUnique({ where: { id } });
  if (!lead) return;

  let clientId = lead.convertedToClientId;
  if (!clientId) {
    const client = await prisma.client.create({
      data: {
        name: lead.venue || lead.name,
        email: lead.email,
        phone: lead.phone,
        city: lead.city,
        country: lead.country || 'Luxembourg',
        notes: [`Converted from lead (${lead.segment}).`, lead.notes].filter(Boolean).join('\n') || null,
      },
    });
    clientId = client.id;
  }
  await prisma.lead.update({ where: { id }, data: { status: 'WON', convertedToClientId: clientId } });
  revalidateLeads(id);
  redirect(`/clients/${clientId}/edit`);
}
