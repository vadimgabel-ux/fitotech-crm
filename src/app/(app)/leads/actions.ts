'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { LeadStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { sendMail } from '@/lib/email';
import { bucketOfTouch } from '@/lib/marketing';
import type { TouchKind } from '@prisma/client';
import { MARKETING_TASK_WHERE } from '@/lib/task-scope';

const STATUSES: LeadStatus[] = ['NEW', 'CONTACTED', 'DEMO', 'WON', 'LOST'];

// Since the team hub was merged in, Task holds both outreach tasks (source
// null) and office tasks (source set). Every task mutation below is an
// outreach action reached from the agenda or a lead, so each one is scoped to
// the outreach half: an id that somehow arrived from the other side finds
// nothing rather than editing an office task from a marketing screen.
// See src/lib/task-scope.ts.
async function marketingTaskOrNull(id: string) {
  return prisma.task.findFirst({
    where: { id, ...MARKETING_TASK_WHERE },
    select: { id: true, leadId: true },
  });
}

// When a message goes out, auto-complete any open lead-linked planner task for that
// channel — so staff don't have to send AND tick a separate to-do.
async function closeLinkedTasks(leadId: string, kind: TouchKind, channel: string) {
  const bucket = bucketOfTouch(kind, channel);
  if (!bucket) return;
  await prisma.task.updateMany({
    where: { leadId, channel: bucket, done: false, ...MARKETING_TASK_WHERE },
    data: { done: true, doneAt: new Date() },
  });
}

export async function setLeadStatus(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  const status = String(formData.get('status') ?? '') as LeadStatus;
  if (!id || !STATUSES.includes(status)) return;
  await prisma.lead.update({ where: { id }, data: { status } });
  revalidatePath('/leads');
}

export async function deleteLead(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  await prisma.lead.delete({ where: { id } });
  revalidatePath('/leads');
}

// Send one outreach touch (email) from i@fitotech.lu and log it on the lead.
export async function sendTouch(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;

  const touch = await prisma.leadTouch.findUnique({ where: { id }, include: { lead: true } });
  if (!touch) throw new Error('Touch not found');
  if (touch.status === 'SENT') return; // already sent — no-op
  if (!touch.lead.email) throw new Error('Lead has no email address — add one or send manually.');

  await sendMail({
    to: touch.lead.email,
    subject: touch.subject,
    text: touch.body,
  });

  await prisma.$transaction([
    prisma.leadTouch.update({
      where: { id },
      data: { status: 'SENT', sentAt: new Date(), sentById: (user as { id?: string }).id ?? null },
    }),
    ...(touch.lead.status === 'NEW'
      ? [prisma.lead.update({ where: { id: touch.leadId }, data: { status: 'CONTACTED' } })]
      : []),
  ]);

  await closeLinkedTasks(touch.leadId, touch.kind, touch.channel);

  revalidatePath('/leads');
  revalidatePath('/dashboard');
  revalidatePath('/marketing/today');
  revalidatePath('/marketing/calendar');
  revalidatePath(`/leads/${touch.leadId}`);
}

// Edit a lead's contact fields from the dashboard (fixes missing/unverified emails).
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
  revalidatePath('/leads');
  revalidatePath(`/leads/${id}`);
}

// Mark a touch as sent manually (used for LinkedIn touches sent by hand) — no email is sent.
export async function markTouchSent(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const touch = await prisma.leadTouch.findUnique({
    where: { id },
    select: { status: true, leadId: true, kind: true, channel: true, lead: { select: { status: true } } },
  });
  if (!touch || touch.status === 'SENT') return;
  await prisma.$transaction([
    prisma.leadTouch.update({ where: { id }, data: { status: 'SENT', sentAt: new Date(), sentById: (user as { id?: string }).id ?? null } }),
    ...(touch.lead.status === 'NEW'
      ? [prisma.lead.update({ where: { id: touch.leadId }, data: { status: 'CONTACTED' } })]
      : []),
  ]);
  await closeLinkedTasks(touch.leadId, touch.kind, touch.channel);
  revalidatePath('/leads');
  revalidatePath('/leads/linkedin');
  revalidatePath('/leads/instagram');
  revalidatePath('/leads/whatsapp');
  revalidatePath('/dashboard');
  revalidatePath('/marketing/today');
  revalidatePath('/marketing/calendar');
  revalidatePath(`/leads/${touch.leadId}`);
}

// Toggle "Chef Ambassador candidate" flag on a lead (bespoke premium pitch).
export async function setAmbassador(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const on = String(formData.get('on') ?? '') === '1';
  await prisma.lead.update({ where: { id }, data: { isAmbassador: on } });
  revalidatePath('/leads');
  revalidatePath(`/leads/${id}`);
}

// Record that the LinkedIn connection request was accepted (or rejected).
export async function setLinkedinAccepted(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const on = String(formData.get('on') ?? '') === '1';
  await prisma.lead.update({
    where: { id },
    data: { linkedinAccepted: on, linkedinAcceptedAt: on ? new Date() : null },
  });
  revalidatePath('/leads');
  revalidatePath('/leads/linkedin');
  revalidatePath('/dashboard');
  revalidatePath('/marketing/today');
  revalidatePath('/marketing/calendar');
  revalidatePath(`/leads/${id}`);
}

// Toggle cron auto-send (autopilot) for a lead.
export async function setAutopilot(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const on = String(formData.get('on') ?? '') === '1';
  await prisma.lead.update({ where: { id }, data: { autopilot: on } });
  revalidatePath('/leads');
  revalidatePath(`/leads/${id}`);
}

// Edit a planned touch (subject / body / schedule) from the dashboard.
export async function updateTouch(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const subject = String(formData.get('subject') ?? '').trim();
  const body = String(formData.get('body') ?? '').trim();
  const scheduledForRaw = String(formData.get('scheduledFor') ?? '').trim();

  const touch = await prisma.leadTouch.findUnique({ where: { id }, select: { status: true, leadId: true } });
  if (!touch || touch.status === 'SENT') return; // never edit an already-sent email

  await prisma.leadTouch.update({
    where: { id },
    data: {
      ...(subject ? { subject } : {}),
      ...(body ? { body } : {}),
      ...(scheduledForRaw ? { scheduledFor: new Date(scheduledForRaw) } : {}),
    },
  });
  revalidatePath('/leads');
  revalidatePath(`/leads/${touch.leadId}`);
}

// Send a TEST copy of a touch to ourselves (i@fitotech.lu) — does not change status.
export async function sendTestTouch(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const touch = await prisma.leadTouch.findUnique({ where: { id } });
  if (!touch) throw new Error('Touch not found');
  const to = process.env.SMTP_USER || process.env.SMTP_FROM || 'i@fitotech.lu';
  await sendMail({ to, subject: `[TEST] ${touch.subject}`, text: touch.body });
}

// Mark a touch as skipped (won't send).
export async function skipTouch(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  await prisma.leadTouch.update({ where: { id }, data: { status: 'SKIPPED' } });
  const t = await prisma.leadTouch.findUnique({ where: { id }, select: { leadId: true } });
  revalidatePath('/leads');
  revalidatePath('/leads/linkedin');
  revalidatePath('/leads/instagram');
  revalidatePath('/leads/whatsapp');
  revalidatePath('/dashboard');
  revalidatePath('/marketing/today');
  revalidatePath('/marketing/calendar');
  if (t) revalidatePath(`/leads/${t.leadId}`);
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
  revalidatePath('/leads');
  redirect(`/clients/${clientId}/edit`);
}

// ─────────────────────────────────────────────────────────────────────
// Marketing planner — tasks, ad-hoc compose, reschedule
// ─────────────────────────────────────────────────────────────────────

// Refresh every surface that shows the marketing agenda / calendar.
function revalidateMarketing() {
  revalidatePath('/dashboard');
  revalidatePath('/marketing/today');
  revalidatePath('/marketing/calendar');
  revalidatePath('/leads');
}

// Create a planner task / reminder — standalone or attached to a lead.
export async function createTask(formData: FormData) {
  const user = await requireUser();
  const title = String(formData.get('title') ?? '').trim();
  if (!title) return;
  const notes = String(formData.get('notes') ?? '').trim();
  const channel = String(formData.get('channel') ?? '').trim();
  const dueRaw = String(formData.get('dueAt') ?? '').trim();
  const leadId = String(formData.get('leadId') ?? '').trim();
  await prisma.task.create({
    data: {
      title,
      notes: notes || null,
      channel: channel || null,
      dueAt: dueRaw ? new Date(dueRaw) : null,
      leadId: leadId || null,
      createdById: (user as { id?: string }).id ?? null,
    },
  });
  revalidateMarketing();
  if (leadId) revalidatePath(`/leads/${leadId}`);
}

// Tick / untick a task.
export async function toggleTaskDone(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const done = String(formData.get('done') ?? '') === '1';
  const found = await marketingTaskOrNull(id);
  if (!found) return;
  const task = await prisma.task.update({
    where: { id },
    data: { done, doneAt: done ? new Date() : null },
  });
  revalidateMarketing();
  if (task.leadId) revalidatePath(`/leads/${task.leadId}`);
}

// Edit a task's fields (title / notes / channel / due date).
export async function updateTask(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const title = String(formData.get('title') ?? '').trim();
  const notes = String(formData.get('notes') ?? '').trim();
  const channel = String(formData.get('channel') ?? '').trim();
  const dueRaw = String(formData.get('dueAt') ?? '').trim();
  if (!(await marketingTaskOrNull(id))) return;
  await prisma.task.update({
    where: { id },
    data: {
      ...(title ? { title } : {}),
      notes: notes || null,
      channel: channel || null,
      dueAt: dueRaw ? new Date(dueRaw) : null,
    },
  });
  const task = await prisma.task.findUnique({ where: { id }, select: { leadId: true } });
  revalidateMarketing();
  if (task?.leadId) revalidatePath(`/leads/${task.leadId}`);
}

export async function deleteTask(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const task = await marketingTaskOrNull(id);
  if (!task) return;
  await prisma.task.delete({ where: { id } });
  revalidateMarketing();
  if (task?.leadId) revalidatePath(`/leads/${task.leadId}`);
}

// Reschedule (or clear the date of) a planned touch — used from the calendar / agenda.
export async function rescheduleTouch(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const dueRaw = String(formData.get('scheduledFor') ?? '').trim();
  const touch = await prisma.leadTouch.findUnique({ where: { id }, select: { status: true, leadId: true } });
  if (!touch || touch.status === 'SENT') return;
  await prisma.leadTouch.update({
    where: { id },
    data: { scheduledFor: dueRaw ? new Date(dueRaw) : null },
  });
  revalidateMarketing();
  revalidatePath(`/leads/${touch.leadId}`);
}

// Send (email) or log (social/messenger) a one-off message to a lead on any channel.
// Records a SENT LeadTouch of kind OTHER so it shows up in the lead's timeline.
export async function composeMessage(formData: FormData) {
  const user = await requireUser();
  const leadId = String(formData.get('leadId') ?? '');
  const channel = String(formData.get('channel') ?? 'email').trim() || 'email';
  const subject = String(formData.get('subject') ?? '').trim();
  const body = String(formData.get('body') ?? '').trim();
  if (!leadId || !body) return;
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) return;

  if (channel === 'email') {
    if (!lead.email) throw new Error('Lead has no email address — add one or pick another channel.');
    await sendMail({ to: lead.email, subject: subject || '(no subject)', text: body });
  }
  // Social / messenger messages are sent by hand in the respective app — here we only log them.

  await prisma.$transaction([
    prisma.leadTouch.create({
      data: {
        leadId, kind: 'OTHER', channel,
        subject: subject || `${channel} message`, body,
        status: 'SENT', sentAt: new Date(), sentById: (user as { id?: string }).id ?? null,
      },
    }),
    ...(lead.status === 'NEW'
      ? [prisma.lead.update({ where: { id: leadId }, data: { status: 'CONTACTED' } })]
      : []),
  ]);
  revalidatePath(`/leads/${leadId}`);
  revalidateMarketing();
}
