import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { OFFICE_TASK_WHERE } from '@/lib/task-scope';
import { TaskRow, isOverdue, type TaskRowData } from './TaskRow';

export const dynamic = 'force-dynamic';

const ROW_SELECT = {
  id: true,
  title: true,
  notes: true,
  dueAt: true,
  allDay: true,
  done: true,
  pinned: true,
  priority: true,
  sortOrder: true,
  parentId: true,
  groupId: true,
  doneAt: true,
  assignee: { select: { name: true } },
  _count: { select: { contacts: true, attachments: true, comments: true, subtasks: true } },
} as const;

type Row = TaskRowData & {
  sortOrder: number;
  parentId: string | null;
  groupId: string | null;
  doneAt: Date | null;
};

// Pinned first, then the dated ones oldest-first (so what is overdue is at the
// top of its group), then the undated ones, then whatever order the hub had.
function byUrgency(a: Row, b: Row) {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  const at = a.dueAt?.getTime() ?? Infinity;
  const bt = b.dueAt?.getTime() ?? Infinity;
  if (at !== bt) return at - bt;
  if (a.priority !== b.priority) return b.priority - a.priority;
  if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
  return a.title.localeCompare(b.title);
}

export default async function TasksPage() {
  const now = new Date();

  const [groups, open, doneRows, doneTotal] = await Promise.all([
    prisma.taskGroup.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true },
    }),
    prisma.task.findMany({
      where: { ...OFFICE_TASK_WHERE, done: false },
      orderBy: [{ dueAt: 'asc' }],
      take: 500,
      select: ROW_SELECT,
    }),
    // Finished work is kept out of the way but not out of reach: the most
    // recent 50, behind a closed disclosure at the bottom of the page.
    prisma.task.findMany({
      where: { ...OFFICE_TASK_WHERE, done: true, parentId: null },
      orderBy: [{ doneAt: 'desc' }, { dueAt: 'desc' }],
      take: 50,
      select: ROW_SELECT,
    }),
    prisma.task.count({ where: { ...OFFICE_TASK_WHERE, done: true } }),
  ]);

  const openRows = open as unknown as Row[];
  const parents = openRows.filter((t) => t.parentId === null);
  const childrenOf = new Map<string, Row[]>();
  for (const t of openRows) {
    if (!t.parentId) continue;
    const list = childrenOf.get(t.parentId) ?? [];
    list.push(t);
    childrenOf.set(t.parentId, list);
  }
  // A subtask whose parent is already done still has to be visible somewhere,
  // or it silently disappears from the list it was created in.
  const orphans = openRows.filter((t) => t.parentId && !parents.some((p) => p.id === t.parentId));

  const overdueCount = openRows.filter((t) => isOverdue(t, now)).length;

  const sections = [
    ...groups.map((g) => ({
      key: g.id,
      name: g.name,
      rows: parents.filter((t) => t.groupId === g.id).sort(byUrgency),
    })),
    {
      key: 'none',
      name: 'No group',
      rows: [...parents.filter((t) => t.groupId === null), ...orphans].sort(byUrgency),
    },
  ].filter((s) => s.rows.length > 0);

  const subtitle =
    openRows.length === 0
      ? `Nothing open · ${doneTotal} done`
      : `${openRows.length} open${overdueCount > 0 ? ` · ${overdueCount} overdue` : ''} · ${doneTotal} done`;

  return (
    // Room for the sticky action bar on a phone, so the last row is never
    // sitting underneath it.
    <div className="pb-24 md:pb-0">
      <PageHeader
        title="Tasks"
        subtitle={subtitle}
        actions={
          <Link href="/tasks/new" className="hidden md:inline-flex">
            <Button>New task</Button>
          </Link>
        }
      />

      {overdueCount > 0 && (
        <p
          role="status"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 max-w-prose"
        >
          <span className="font-semibold tabular-nums">{overdueCount}</span>{' '}
          {overdueCount === 1 ? 'task is' : 'tasks are'} past their date. They are marked{' '}
          <span className="font-semibold">⚠ Overdue</span> and sit at the top of their group.
        </p>
      )}

      {openRows.length === 0 ? (
        <Card className="p-8 sm:p-10 text-center">
          <p className="font-medium text-neutral-800">Nothing open</p>
          <p className="mt-1 text-sm text-neutral-500 max-w-md mx-auto">
            {doneTotal > 0
              ? 'Everything on the list is done. New work goes here — a job, a follow-up, something to bring to the next expo.'
              : 'This is the office to-do list: a job, a follow-up, something to bring to the next expo.'}
          </p>
          <Link href="/tasks/new" className="mt-4 inline-block">
            <Button size="lg">Add the first task</Button>
          </Link>
        </Card>
      ) : (
        <div className="space-y-6">
          {sections.map((section) => (
            <section key={section.key}>
              <h2 className="mb-2 flex items-baseline gap-2 text-xs font-bold uppercase tracking-wide text-neutral-600">
                {section.name}
                <span className="font-normal tabular-nums text-neutral-500">
                  {section.rows.length}
                </span>
              </h2>
              <Card className="overflow-hidden">
                <ul className="divide-y divide-neutral-100">
                  {section.rows.flatMap((task) => [
                    <TaskRow key={task.id} task={task} now={now} />,
                    // Subtasks sit directly under their parent, indented, in
                    // the same list — not on a page of their own.
                    ...(childrenOf.get(task.id) ?? [])
                      .sort(byUrgency)
                      .map((child) => (
                        <TaskRow key={child.id} task={child} now={now} nested />
                      )),
                  ])}
                </ul>
              </Card>
            </section>
          ))}
        </div>
      )}

      {doneRows.length > 0 && (
        <details className="mt-6 group">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-3 text-sm font-medium text-neutral-700 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            <span aria-hidden="true" className="text-neutral-500 group-open:hidden">
              ▸
            </span>
            <span aria-hidden="true" className="hidden text-neutral-500 group-open:inline">
              ▾
            </span>
            Done
            <span className="tabular-nums text-neutral-500">{doneTotal}</span>
          </summary>
          <Card className="mt-2 overflow-hidden">
            <ul className="divide-y divide-neutral-100">
              {(doneRows as unknown as Row[]).map((task) => (
                <TaskRow key={task.id} task={task} now={now} />
              ))}
            </ul>
            {doneTotal > doneRows.length && (
              <p className="border-t border-neutral-100 px-4 py-3 text-xs text-neutral-500">
                The {doneRows.length} most recently finished are shown, of {doneTotal} in all.
              </p>
            )}
          </Card>
        </details>
      )}

      {/* Mobile: the one primary action, in the thumb zone (§4). */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Link href="/tasks/new" className="block">
          <Button size="lg" className="w-full">
            New task
          </Button>
        </Link>
      </div>
    </div>
  );
}
