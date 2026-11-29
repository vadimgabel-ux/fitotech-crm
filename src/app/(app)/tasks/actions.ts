'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { luxWallClockToInstant } from '@/lib/date';
import { OFFICE_TASK_SOURCE, OFFICE_TASK_WHERE } from '@/lib/task-scope';

// Office tasks — the hub's task list, now living here. Every write in this file
// stays inside the office half of the Task table: a create stamps
// OFFICE_TASK_SOURCE, and every update, toggle and delete first checks that the
// row it was handed is an office row (OFFICE_TASK_WHERE). A task id typed into
// the URL cannot reach one of the campaign's leftover rows through these
// actions (see src/lib/task-scope.ts).

const schema = z.object({
  title: z.string().trim().min(1, 'A task needs a title.'),
  notes: z.string().trim().optional(),
  dueDate: z.string().trim().optional(),
  dueTime: z.string().trim().optional(),
  dueEndDate: z.string().trim().optional(),
  dueEndTime: z.string().trim().optional(),
  groupId: z.string().trim().optional(),
  newGroupName: z.string().trim().optional(),
  assigneeId: z.string().trim().optional(),
  parentId: z.string().trim().optional(),
  priority: z.string().trim().optional(),
  pinned: z.string().trim().optional(),
  reminderMinutes: z.string().trim().optional(),
  // Set when the form was opened from a person's page: the client the task is
  // filed under, the contact to link, and where to go back to afterwards.
  clientId: z.string().trim().optional(),
  contactId: z.string().trim().optional(),
  leadId: z.string().trim().optional(),
  backTo: z.string().trim().optional(),
});

/**
 * Where "Add task" returns to. A task started from a client belongs back on
 * that client, not on the task list — the form was opened from a screen the
 * user was in the middle of reading.
 *
 * The value arrives in a form field, so it is treated as input: only the three
 * person screens are accepted, by shape, and anything else falls back to the
 * task itself. An unchecked value here would make the form an open redirect.
 */
const PERSON_HREF = /^\/(clients\/[A-Za-z0-9_-]+\/edit|contacts\/[A-Za-z0-9_-]+|leads\/[A-Za-z0-9_-]+)$/;

function safeBackTo(backTo?: string): string | null {
  const v = (backTo ?? '').trim();
  return v && PERSON_HREF.test(v) ? v : null;
}

function revalidateTasks(id?: string) {
  revalidatePath('/tasks');
  if (id) {
    revalidatePath(`/tasks/${id}`);
    revalidatePath(`/tasks/${id}/edit`);
  }
  // A task can be shown on a contact's page through TaskContact, on a client's
  // through Task.clientId and on a lead's through Task.leadId.
  revalidatePath('/contacts');
  revalidatePath('/clients');
  revalidatePath('/leads');
}

function parse(formData: FormData) {
  return schema.safeParse({
    title: formData.get('title') ?? '',
    notes: formData.get('notes') ?? '',
    dueDate: formData.get('dueDate') ?? '',
    dueTime: formData.get('dueTime') ?? '',
    dueEndDate: formData.get('dueEndDate') ?? '',
    dueEndTime: formData.get('dueEndTime') ?? '',
    groupId: formData.get('groupId') ?? '',
    newGroupName: formData.get('newGroupName') ?? '',
    assigneeId: formData.get('assigneeId') ?? '',
    parentId: formData.get('parentId') ?? '',
    priority: formData.get('priority') ?? '',
    pinned: formData.get('pinned') ?? '',
    reminderMinutes: formData.get('reminderMinutes') ?? '',
    clientId: formData.get('clientId') ?? '',
    contactId: formData.get('contactId') ?? '',
    leadId: formData.get('leadId') ?? '',
    backTo: formData.get('backTo') ?? '',
  });
}

/**
 * A date with no time is a whole day, not midnight. `dueAt` holds the start of
 * that Luxembourg day so the agenda can sort on one column, and `allDay` tells
 * every screen to print the date alone — the 00:00 is an implementation detail
 * and must never reach the user (ui-guidelines §10, and the Task model note).
 */
function dueFrom(date?: string, time?: string) {
  if (!date) return { dueAt: null, allDay: false };
  const at = luxWallClockToInstant(date, time || null);
  if (!at) return { dueAt: null, allDay: false };
  return { dueAt: at, allDay: !time };
}

// A group can be picked from the list or typed in on the spot — on a phone,
// having to leave the form to create "Expo" first is how a task gets dropped.
async function resolveGroupId(groupId?: string, newGroupName?: string) {
  const name = (newGroupName ?? '').trim();
  if (name) {
    const existing = await prisma.taskGroup.findUnique({ where: { name }, select: { id: true } });
    if (existing) return existing.id;
    const created = await prisma.taskGroup.create({ data: { name }, select: { id: true } });
    return created.id;
  }
  return groupId || null;
}

async function officeTaskOr404(id: string) {
  const task = await prisma.task.findFirst({
    where: { id, ...OFFICE_TASK_WHERE },
    select: { id: true, parentId: true },
  });
  if (!task) throw new Error('That task is not in the office list — it may have been deleted.');
  return task;
}

export async function createOfficeTask(_prev: string | null, formData: FormData) {
  const user = await requireUser();
  const parsed = parse(formData);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Could not save this task.';
  const v = parsed.data;

  const { dueAt, allDay } = dueFrom(v.dueDate, v.dueTime);
  const end = dueFrom(v.dueEndDate, v.dueEndTime);
  if (end.dueAt && dueAt && end.dueAt.getTime() < dueAt.getTime()) {
    return 'The end date is before the start date.';
  }

  // A subtask belongs to its parent's group, so the two cannot drift apart in
  // the list; one level of nesting is all the list renders.
  let parentId: string | null = null;
  let groupId: string | null = null;
  if (v.parentId) {
    const parent = await prisma.task.findFirst({
      where: { id: v.parentId, ...OFFICE_TASK_WHERE },
      select: { id: true, groupId: true, parentId: true },
    });
    if (!parent) return 'That parent task no longer exists.';
    parentId = parent.parentId ?? parent.id;
    groupId = parent.groupId;
  } else {
    groupId = await resolveGroupId(v.groupId, v.newGroupName);
  }

  // Attached to a person, when the form was opened from one. A client id that
  // names nothing is dropped rather than failing the save: the task is the
  // thing being written, and a bad id in a hidden field is not the user's
  // mistake to be punished for.
  const clientId = v.clientId
    ? (await prisma.client.findUnique({ where: { id: v.clientId }, select: { id: true } }))?.id ??
      null
    : null;
  const contactId = v.contactId
    ? (await prisma.contact.findUnique({ where: { id: v.contactId }, select: { id: true } }))?.id ??
      null
    : null;
  const leadId = v.leadId
    ? (await prisma.lead.findUnique({ where: { id: v.leadId }, select: { id: true } }))?.id ?? null
    : null;

  const created = await prisma.task.create({
    data: {
      title: v.title,
      clientId,
      leadId,
      ...(contactId ? { contacts: { create: { contactId } } } : {}),
      notes: v.notes || null,
      dueAt,
      allDay,
      dueEndAt: end.dueAt,
      groupId,
      parentId,
      assigneeId: v.assigneeId || null,
      priority: v.priority === 'high' ? 1 : 0,
      pinned: v.pinned === 'on',
      reminderMinutes: v.reminderMinutes ? Number(v.reminderMinutes) : null,
      source: OFFICE_TASK_SOURCE,
      createdById: (user as { id?: string }).id ?? null,
    },
    select: { id: true, parentId: true },
  });

  revalidateTasks(created.id);
  if (clientId) revalidatePath(`/clients/${clientId}/edit`);
  if (contactId) revalidatePath(`/contacts/${contactId}`);
  if (leadId) revalidatePath(`/leads/${leadId}`);

  // Back to the person whose page this was started from, if that is where it
  // came from; otherwise to the task that was just written.
  const back = safeBackTo(v.backTo);
  if (back) redirect(back);
  redirect(created.parentId ? `/tasks/${created.parentId}` : `/tasks/${created.id}`);
}

export async function updateOfficeTask(id: string, _prev: string | null, formData: FormData) {
  await requireUser();
  await officeTaskOr404(id);
  const parsed = parse(formData);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? 'Could not save this task.';
  const v = parsed.data;

  const { dueAt, allDay } = dueFrom(v.dueDate, v.dueTime);
  const end = dueFrom(v.dueEndDate, v.dueEndTime);
  if (end.dueAt && dueAt && end.dueAt.getTime() < dueAt.getTime()) {
    return 'The end date is before the start date.';
  }

  const task = await prisma.task.findUnique({ where: { id }, select: { parentId: true } });
  const groupId = task?.parentId ? undefined : await resolveGroupId(v.groupId, v.newGroupName);

  await prisma.task.update({
    where: { id },
    data: {
      title: v.title,
      notes: v.notes || null,
      dueAt,
      allDay,
      dueEndAt: end.dueAt,
      ...(groupId === undefined ? {} : { groupId }),
      assigneeId: v.assigneeId || null,
      priority: v.priority === 'high' ? 1 : 0,
      pinned: v.pinned === 'on',
      reminderMinutes: v.reminderMinutes ? Number(v.reminderMinutes) : null,
    },
  });

  revalidateTasks(id);
  redirect(`/tasks/${id}`);
}

// Tick / untick. Reversible and local to one row, so it is a one-tap control
// with no confirmation (ui-guidelines §7).
export async function toggleOfficeTaskDone(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  await officeTaskOr404(id);
  const done = String(formData.get('done') ?? '') === '1';

  await prisma.task.update({
    where: { id },
    data: { done, doneAt: done ? new Date() : null },
  });

  // Finishing a parent finishes what is left under it: a parent that reads
  // "done" above three open children is a lie about the state of the job.
  if (done) {
    await prisma.task.updateMany({
      where: { parentId: id, done: false },
      data: { done: true, doneAt: new Date() },
    });
  }
  revalidateTasks(id);
}

export async function deleteOfficeTask(formData: FormData) {
  await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const task = await officeTaskOr404(id);
  // Subtasks, comments, attachments and contact links go with it (the cascades
  // in the schema); the contacts themselves do not.
  await prisma.task.delete({ where: { id } });
  revalidateTasks();
  redirect(task.parentId ? `/tasks/${task.parentId}` : '/tasks');
}

export async function addOfficeTaskComment(formData: FormData) {
  const user = await requireUser();
  const taskId = String(formData.get('taskId') ?? '');
  const body = String(formData.get('body') ?? '').trim();
  if (!taskId || !body) return;
  await officeTaskOr404(taskId);
  await prisma.taskComment.create({
    data: { taskId, body, authorId: (user as { id?: string }).id ?? null },
  });
  revalidateTasks(taskId);
}

export async function linkContactToTask(formData: FormData) {
  await requireUser();
  const taskId = String(formData.get('taskId') ?? '');
  const contactId = String(formData.get('contactId') ?? '');
  if (!taskId || !contactId) return;
  await officeTaskOr404(taskId);
  const existing = await prisma.taskContact.findUnique({
    where: { taskId_contactId: { taskId, contactId } },
    select: { taskId: true },
  });
  if (!existing) await prisma.taskContact.create({ data: { taskId, contactId } });
  revalidateTasks(taskId);
  revalidatePath(`/contacts/${contactId}`);
}

export async function unlinkContactFromTask(formData: FormData) {
  await requireUser();
  const taskId = String(formData.get('taskId') ?? '');
  const contactId = String(formData.get('contactId') ?? '');
  if (!taskId || !contactId) return;
  await officeTaskOr404(taskId);
  await prisma.taskContact
    .delete({ where: { taskId_contactId: { taskId, contactId } } })
    .catch(() => undefined);
  revalidateTasks(taskId);
  revalidatePath(`/contacts/${contactId}`);
}
