// What we owe this client, beside what they have bought.
//
// Orders and lifetime totals were already here; this is the other half of
// "open the client and see everything". A task could not be attached to a
// client at all until `Task.clientId` was added, because a Client was defined
// as somebody we invoice rather than somebody we work with — so this card is
// new work, not a moved list.
//
// The rows are the same `TaskRow` the task list and the contact page use, down
// to the tick box, so ticking something off is one tap from here and the three
// screens read as one family rather than three designs.

import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { OFFICE_TASK_WHERE } from '@/lib/task-scope';
import { TaskRow, TASK_ROW_SELECT, isOverdue, type TaskRowData } from '../../../tasks/TaskRow';

export async function ClientTasks({ clientId }: { clientId: string }) {
  const now = new Date();

  const [open, doneCount] = await Promise.all([
    prisma.task.findMany({
      where: { ...OFFICE_TASK_WHERE, clientId, done: false },
      orderBy: [{ pinned: 'desc' }, { dueAt: 'asc' }, { createdAt: 'desc' }],
      take: 50,
      select: TASK_ROW_SELECT,
    }),
    prisma.task.count({ where: { ...OFFICE_TASK_WHERE, clientId, done: true } }),
  ]);

  const rows = open as unknown as TaskRowData[];
  const overdue = rows.filter((t) => isOverdue(t, now)).length;

  const newTask = (
    <Link href={`/tasks/new?client=${clientId}`} className="inline-flex">
      <Button variant="secondary" size="md">
        New task
      </Button>
    </Link>
  );

  if (rows.length === 0) {
    return (
      <Card className="mt-4">
        <CardBody>
          <div className="font-display font-semibold mb-1">Tasks</div>
          <p className="text-sm text-neutral-600 max-w-prose">
            {doneCount > 0
              ? `Nothing open for this client. ${doneCount} ${doneCount === 1 ? 'task is' : 'tasks are'} done.`
              : 'Nothing open for this client. A job, a price list to send, a visit to arrange — it goes here and shows up in the task list with their name on it.'}
          </p>
          <div className="mt-3">{newTask}</div>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card className="mt-4 overflow-hidden">
      <CardBody className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-display font-semibold">Tasks</div>
            <p className="mt-0.5 text-sm text-neutral-500 tabular-nums">
              {rows.length} open
              {overdue > 0 && ` · ${overdue} overdue`}
              {doneCount > 0 && ` · ${doneCount} done`}
            </p>
          </div>
          {newTask}
        </div>
      </CardBody>

      <ul className="border-t border-neutral-200 divide-y divide-neutral-100">
        {rows.map((task) => (
          <TaskRow key={task.id} task={task} now={now} hidePerson />
        ))}
      </ul>

      {rows.length === 50 && (
        <p className="border-t border-neutral-200 px-4 py-3 text-xs text-neutral-500">
          The 50 oldest open tasks are shown.
        </p>
      )}
    </Card>
  );
}
