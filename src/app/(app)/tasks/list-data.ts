import type { Prisma } from '@prisma/client';
import { TASK_PEOPLE_SELECT, taskPerson } from '@/lib/task-people';

// What the task list sends to the browser, and the one function that makes it
// from a database row — so the first page load and every server answer give
// the list the same shape.

export type ListPerson = { name: string; href: string; others: number } | null;

export type ListTask = {
  id: string;
  title: string;
  notes: string | null;
  dueAt: string | null;
  /** The end of a task that spans days or hours; null for most. */
  dueEndAt: string | null;
  allDay: boolean;
  done: boolean;
  doneAt: string | null;
  priority: number;
  pinned: boolean;
  sortOrder: number;
  createdAt: string;
  parentId: string | null;
  groupId: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  person: ListPerson;
  files: number;
  comments: number;
};

export const LIST_SELECT = {
  id: true,
  title: true,
  notes: true,
  dueAt: true,
  dueEndAt: true,
  allDay: true,
  done: true,
  doneAt: true,
  priority: true,
  pinned: true,
  sortOrder: true,
  createdAt: true,
  parentId: true,
  groupId: true,
  assigneeId: true,
  assignee: { select: { name: true } },
  ...TASK_PEOPLE_SELECT,
  _count: { select: { contacts: true, attachments: true, comments: true } },
} satisfies Prisma.TaskSelect;

export type ListRow = Prisma.TaskGetPayload<{ select: typeof LIST_SELECT }>;

export function toListTask(r: ListRow): ListTask {
  return {
    id: r.id,
    title: r.title,
    notes: r.notes,
    dueAt: r.dueAt ? r.dueAt.toISOString() : null,
    dueEndAt: r.dueEndAt ? r.dueEndAt.toISOString() : null,
    allDay: r.allDay,
    done: r.done,
    doneAt: r.doneAt ? r.doneAt.toISOString() : null,
    priority: r.priority,
    pinned: r.pinned,
    sortOrder: r.sortOrder,
    createdAt: r.createdAt.toISOString(),
    parentId: r.parentId,
    groupId: r.groupId,
    assigneeId: r.assigneeId,
    assigneeName: r.assignee?.name ?? null,
    person: taskPerson(r),
    files: r._count.attachments,
    comments: r._count.comments,
  };
}

// ── The answers the list's server actions give ──────────────────────────────

export type Res<T = object> = ({ ok: true } & T) | { ok: false; error: string };

export type ContactHit = { id: string; name: string; company: string | null };

export type TaskDetail = {
  contacts: ContactHit[];
  client: { id: string; name: string } | null;
  lead: { id: string; name: string } | null;
  attachments: { id: string; filename: string; size: number | null }[];
  comments: number;
};

export type GroupOption = { id: string; name: string };
export type UserOption = { id: string; name: string };

export type CreateInput = {
  title: string;
  parentId?: string | null;
  groupId?: string | null;
  /** YYYY-MM-DD, Luxembourg. Becomes an all-day due date. */
  dueDate?: string | null;
};

/** Only the keys present are written. `dueTime` empty means a whole day. */
export type UpdatePatch = {
  title?: string;
  notes?: string | null;
  dueDate?: string | null;
  dueTime?: string | null;
  priority?: number;
  assigneeId?: string | null;
  groupId?: string | null;
  newGroupName?: string;
};

export type TaskApi = {
  create(input: CreateInput): Promise<Res<{ task: ListTask }>>;
  update(id: string, patch: UpdatePatch): Promise<Res<{ task: ListTask; group: GroupOption | null }>>;
  setDone(id: string, done: boolean): Promise<Res<{ doneAt: string | null; childIds: string[] }>>;
  setParent(
    id: string,
    parentId: string | null,
    order: string[],
  ): Promise<Res<{ task: ListTask; sortOrders: Record<string, number> }>>;
  reorder(order: string[]): Promise<Res<{ sortOrders: Record<string, number> }>>;
  remove(id: string): Promise<Res>;
  detail(id: string): Promise<Res<{ detail: TaskDetail }>>;
  searchContacts(q: string, taskId: string): Promise<Res<{ contacts: ContactHit[] }>>;
  link(taskId: string, contactId: string): Promise<Res<{ person: ListPerson; contacts: ContactHit[] }>>;
  unlink(taskId: string, contactId: string): Promise<Res<{ person: ListPerson; contacts: ContactHit[] }>>;
};
