'use server';

import { unstable_rethrow } from 'next/navigation';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { luxWallClockToInstant } from '@/lib/date';
import { taskPerson } from '@/lib/task-people';
import { OFFICE_TASK_SOURCE, OFFICE_TASK_WHERE } from '@/lib/task-scope';
import {
  LIST_SELECT,
  toListTask,
  type ContactHit,
  type CreateInput,
  type ListTask,
  type Res,
  type TaskDetail,
  type UpdatePatch,
} from './list-data';

// ─────────────────────────────────────────────────────────────────────
// The writes behind the task list. Unlike actions.ts they never redirect and
// never revalidate: they return a plain answer — `{ ok: true, … }` or
// `{ ok: false, error }` — because the list already shows the result and only
// needs to know whether to keep it or take it back.
//
// Every one of them stays inside the office half of the Task table
// (OFFICE_TASK_WHERE), exactly as actions.ts does: an id typed into a request
// cannot reach one of the campaign's leftover rows.
// ─────────────────────────────────────────────────────────────────────

const GONE = 'That task is not on the list any more — it may have been deleted. Reload the page.';
const DOWN = 'The server could not save this. Check your connection and try again.';

class Refused extends Error {}

async function run<T extends object>(fn: () => Promise<T>): Promise<Res<T>> {
  try {
    return { ok: true, ...(await fn()) };
  } catch (e) {
    // A redirect to /login (the session ended) is not a failed save.
    unstable_rethrow(e);
    if (e instanceof Refused) return { ok: false, error: e.message };
    console.error('[tasks/list-actions]', e);
    return { ok: false, error: DOWN };
  }
}

async function officeTask(id: string) {
  const t = await prisma.task.findFirst({
    where: { id, ...OFFICE_TASK_WHERE },
    select: { id: true, parentId: true, groupId: true, done: true, doneAt: true, dueEndAt: true },
  });
  if (!t) throw new Refused(GONE);
  return t;
}

async function listTask(id: string): Promise<ListTask> {
  const row = await prisma.task.findFirst({
    where: { id, ...OFFICE_TASK_WHERE },
    select: LIST_SELECT,
  });
  if (!row) throw new Refused(GONE);
  return toListTask(row);
}

/** Write `sortOrder = position` for the given ids, touching only what changed. */
async function renumber(order: string[]): Promise<Record<string, number>> {
  const ids = Array.from(new Set(order));
  const current = await prisma.task.findMany({
    where: { id: { in: ids }, ...OFFICE_TASK_WHERE },
    select: { id: true, sortOrder: true },
  });
  const have = new Map(current.map((c) => [c.id, c.sortOrder]));
  const sortOrders: Record<string, number> = {};
  const writes: Prisma.PrismaPromise<unknown>[] = [];
  ids.forEach((id, i) => {
    if (!have.has(id)) return;
    sortOrders[id] = i;
    if (have.get(id) !== i) {
      writes.push(prisma.task.update({ where: { id }, data: { sortOrder: i }, select: { id: true } }));
    }
  });
  if (writes.length) await prisma.$transaction(writes);
  return sortOrders;
}

function dueFrom(date: string | null | undefined, time: string | null | undefined) {
  if (!date) return { dueAt: null as Date | null, allDay: false };
  const at = luxWallClockToInstant(date, time || null);
  if (!at) throw new Refused('That date is not valid.');
  return { dueAt: at, allDay: !time };
}

const title = z.string().trim().min(1, 'A task needs a title.').max(300, 'Keep the title under 300 characters.');

// ── Create ───────────────────────────────────────────────────────────────────

export async function quickCreateTask(input: CreateInput) {
  return run(async () => {
    const user = await requireUser();
    const t = title.safeParse(input.title);
    if (!t.success) throw new Refused(t.error.issues[0]?.message ?? 'A task needs a title.');

    // A step lives under a top-level task, in that task's group; one level of
    // nesting is all the list draws.
    let parentId: string | null = null;
    let groupId: string | null = input.groupId || null;
    if (input.parentId) {
      const parent = await officeTask(input.parentId);
      parentId = parent.parentId ?? parent.id;
      groupId = parent.parentId
        ? (await prisma.task.findUnique({ where: { id: parent.parentId }, select: { groupId: true } }))
            ?.groupId ?? null
        : parent.groupId;
    } else if (groupId) {
      const g = await prisma.taskGroup.findUnique({ where: { id: groupId }, select: { id: true } });
      groupId = g?.id ?? null;
    }

    const { dueAt, allDay } = dueFrom(input.dueDate, null);

    // The end of its level: the list reads top to bottom by `sortOrder`.
    const last = await prisma.task.aggregate({
      where: { ...OFFICE_TASK_WHERE, parentId },
      _max: { sortOrder: true },
    });
    const sortOrder = (last._max.sortOrder ?? 0) + 1;

    const created = await prisma.task.create({
      data: {
        title: t.data,
        parentId,
        groupId,
        dueAt,
        allDay,
        sortOrder,
        source: OFFICE_TASK_SOURCE,
        createdById: (user as { id?: string }).id ?? null,
      },
      select: LIST_SELECT,
    });
    return { task: toListTask(created) };
  });
}

// ── Edit ─────────────────────────────────────────────────────────────────────

const patchSchema = z.object({
  title: title.optional(),
  notes: z.string().max(20000, 'The notes are too long.').nullable().optional(),
  dueDate: z.string().trim().nullable().optional(),
  dueTime: z.string().trim().nullable().optional(),
  priority: z.number().int().min(0).max(1).optional(),
  assigneeId: z.string().trim().nullable().optional(),
  groupId: z.string().trim().nullable().optional(),
  newGroupName: z.string().trim().max(80, 'Keep the group name under 80 characters.').optional(),
});

export async function updateTask(id: string, patch: UpdatePatch) {
  return run(async () => {
    await requireUser();
    const parsed = patchSchema.safeParse(patch);
    if (!parsed.success) throw new Refused(parsed.error.issues[0]?.message ?? 'Could not save this.');
    const v = parsed.data;
    const task = await officeTask(id);

    const data: Record<string, unknown> = {};
    if (v.title !== undefined) data.title = v.title;
    if (v.notes !== undefined) data.notes = v.notes?.trim() ? v.notes.trim() : null;
    if (v.priority !== undefined) data.priority = v.priority;
    if (v.assigneeId !== undefined) {
      if (v.assigneeId) {
        const u = await prisma.user.findUnique({ where: { id: v.assigneeId }, select: { id: true } });
        if (!u) throw new Refused('That person is not a user of the CRM.');
      }
      data.assigneeId = v.assigneeId || null;
    }

    if ('dueDate' in patch || 'dueTime' in patch) {
      const { dueAt, allDay } = dueFrom(v.dueDate, v.dueTime);
      data.dueAt = dueAt;
      data.allDay = allDay;
      // An end that now falls before the start (or a start that is gone) is
      // dropped rather than left contradicting it.
      if (task.dueEndAt && (!dueAt || task.dueEndAt.getTime() < dueAt.getTime())) data.dueEndAt = null;
    }

    let group: { id: string; name: string } | null = null;
    let newGroupId: string | null | undefined;
    if (v.newGroupName) {
      group =
        (await prisma.taskGroup.findUnique({
          where: { name: v.newGroupName },
          select: { id: true, name: true },
        })) ??
        (await prisma.taskGroup.create({ data: { name: v.newGroupName }, select: { id: true, name: true } }));
      newGroupId = group.id;
    } else if ('groupId' in patch) {
      newGroupId = v.groupId || null;
      if (newGroupId) {
        const g = await prisma.taskGroup.findUnique({
          where: { id: newGroupId },
          select: { id: true, name: true },
        });
        if (!g) throw new Refused('That group no longer exists.');
        group = g;
      }
    }
    if (newGroupId !== undefined) {
      if (task.parentId) throw new Refused('A step stays in its task’s group. Move the task instead.');
      data.groupId = newGroupId;
    }

    await prisma.$transaction([
      prisma.task.update({ where: { id }, data, select: { id: true } }),
      // Steps follow their task's group, so the two cannot drift apart.
      ...(newGroupId !== undefined
        ? [prisma.task.updateMany({ where: { parentId: id }, data: { groupId: newGroupId } })]
        : []),
    ]);

    return { task: await listTask(id), group };
  });
}

// ── Complete / reopen ────────────────────────────────────────────────────────

// Finishing a task finishes its open steps with the same timestamp; reopening
// it brings back exactly the steps that were finished *with it* (same
// timestamp), and leaves alone any step that was ticked on its own earlier.
export async function setTaskDone(id: string, done: boolean) {
  return run(async () => {
    await requireUser();
    const task = await officeTask(id);

    if (done) {
      if (task.done) return { doneAt: task.doneAt?.toISOString() ?? null, childIds: [] as string[] };
      const at = new Date();
      const open = await prisma.task.findMany({
        where: { parentId: id, done: false },
        select: { id: true },
      });
      await prisma.$transaction([
        prisma.task.update({ where: { id }, data: { done: true, doneAt: at }, select: { id: true } }),
        prisma.task.updateMany({ where: { parentId: id, done: false }, data: { done: true, doneAt: at } }),
      ]);
      return { doneAt: at.toISOString(), childIds: open.map((c) => c.id) };
    }

    const together = task.doneAt
      ? await prisma.task.findMany({
          where: { parentId: id, done: true, doneAt: task.doneAt },
          select: { id: true },
        })
      : [];
    await prisma.$transaction([
      prisma.task.update({ where: { id }, data: { done: false, doneAt: null }, select: { id: true } }),
      ...(together.length
        ? [
            prisma.task.updateMany({
              where: { id: { in: together.map((c) => c.id) } },
              data: { done: false, doneAt: null },
            }),
          ]
        : []),
    ]);
    return { doneAt: null, childIds: together.map((c) => c.id) };
  });
}

// ── Indent, outdent, reorder ─────────────────────────────────────────────────

/**
 * Make `id` a step of `parentId` (or, with null, a task of its own again) and
 * write the order of the level it lands in. `order` is that level's ids from
 * top to bottom, `id` among them.
 */
export async function setTaskParent(id: string, parentId: string | null, order: string[]) {
  return run(async () => {
    await requireUser();
    const task = await officeTask(id);

    let groupId = task.groupId;
    if (parentId) {
      if (parentId === id) throw new Refused('A task cannot be a step of itself.');
      const steps = await prisma.task.count({ where: { parentId: id } });
      if (steps > 0) throw new Refused('A task that has steps of its own cannot become a step.');
      const parent = await officeTask(parentId);
      if (parent.parentId) throw new Refused('Steps go one level deep. Pick the task above it instead.');
      groupId = parent.groupId;
    }

    await prisma.task.update({
      where: { id },
      data: { parentId: parentId || null, groupId },
      select: { id: true },
    });
    const sortOrders = await renumber(order.includes(id) ? order : [...order, id]);
    return { task: await listTask(id), sortOrders };
  });
}

export async function reorderTasks(order: string[]) {
  return run(async () => {
    await requireUser();
    if (order.length > 2000) throw new Refused('Too many tasks to reorder at once.');
    return { sortOrders: await renumber(order) };
  });
}

// ── Delete ───────────────────────────────────────────────────────────────────

export async function deleteTask(id: string) {
  return run(async () => {
    await requireUser();
    await officeTask(id);
    // Steps, comments, attachments and contact links go with it (schema
    // cascades); the contacts themselves do not.
    await prisma.task.delete({ where: { id } });
    return {};
  });
}

// ── Detail panel ─────────────────────────────────────────────────────────────

export async function getTaskDetail(id: string) {
  return run(async () => {
    await requireUser();
    const t = await prisma.task.findFirst({
      where: { id, ...OFFICE_TASK_WHERE },
      select: {
        client: { select: { id: true, name: true } },
        lead: { select: { id: true, name: true, venue: true } },
        contacts: {
          orderBy: { createdAt: 'asc' },
          select: { contact: { select: { id: true, name: true, company: true } } },
        },
        attachments: {
          orderBy: { createdAt: 'asc' },
          select: { id: true, filename: true, size: true },
        },
        _count: { select: { comments: true } },
      },
    });
    if (!t) throw new Refused(GONE);
    const detail: TaskDetail = {
      contacts: t.contacts.map((c) => c.contact),
      client: t.client,
      lead: t.lead ? { id: t.lead.id, name: t.lead.venue || t.lead.name } : null,
      attachments: t.attachments,
      comments: t._count.comments,
    };
    return { detail };
  });
}

export async function searchContactsForTask(q: string, taskId: string) {
  return run(async () => {
    await requireUser();
    const term = q.trim().slice(0, 80);
    if (!term) return { contacts: [] as ContactHit[] };
    const contacts = await prisma.contact.findMany({
      where: {
        tasks: { none: { taskId } },
        OR: [
          { name: { contains: term, mode: 'insensitive' } },
          { company: { contains: term, mode: 'insensitive' } },
        ],
      },
      orderBy: { name: 'asc' },
      take: 8,
      select: { id: true, name: true, company: true },
    });
    return { contacts };
  });
}

async function peopleOf(taskId: string) {
  const t = await prisma.task.findFirst({
    where: { id: taskId, ...OFFICE_TASK_WHERE },
    select: {
      ...LIST_SELECT,
      contacts: {
        orderBy: { createdAt: 'asc' },
        select: { contact: { select: { id: true, name: true, company: true } } },
      },
    },
  });
  if (!t) throw new Refused(GONE);
  // `taskPerson` reads the first link only; the select above is a superset.
  return {
    person: taskPerson(t),
    contacts: t.contacts.map((c) => c.contact),
  };
}

export async function linkTaskContact(taskId: string, contactId: string) {
  return run(async () => {
    await requireUser();
    await officeTask(taskId);
    const contact = await prisma.contact.findUnique({ where: { id: contactId }, select: { id: true } });
    if (!contact) throw new Refused('That contact no longer exists.');
    await prisma.taskContact.upsert({
      where: { taskId_contactId: { taskId, contactId } },
      create: { taskId, contactId },
      update: {},
    });
    return peopleOf(taskId);
  });
}

export async function unlinkTaskContact(taskId: string, contactId: string) {
  return run(async () => {
    await requireUser();
    await officeTask(taskId);
    await prisma.taskContact.deleteMany({ where: { taskId, contactId } });
    return peopleOf(taskId);
  });
}
